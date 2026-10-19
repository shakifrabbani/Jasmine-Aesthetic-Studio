<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\Booking;
use App\Models\Branch;
use App\Models\Coupon;
use App\Models\CouponRedemption;
use App\Models\Customer;
use App\Models\Invoice;
use App\Models\Service;
use App\Models\Staff;
use App\Services\Interfaces\CouponServiceInterface;
use App\Services\Interfaces\PaymentServiceInterface;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Laravel\Sanctum\Sanctum;
use RuntimeException;
use Tests\TestCase;

/** Coupons at the till: made by the Super Admin, used up only by the bill they discount. */
class PosCouponTest extends TestCase
{
    use RefreshDatabase;

    private Service $gel;

    private Service $art;

    protected function setUp(): void
    {
        parent::setUp();

        $this->gel = Service::factory()->create(['name' => 'Gel Manicure', 'price' => 3000, 'discount_price' => null]);
        $this->art = Service::factory()->create(['name' => 'Nail Art', 'price' => 1000, 'discount_price' => null]);
    }

    private function coupon(array $attributes = []): Coupon
    {
        return Coupon::factory()->create([
            'code' => 'WELCOME10', 'discount_type' => 'percentage', 'discount_value' => 10,
            'min_amount' => null, 'max_discount' => null, 'usage_limit' => null, 'per_customer_limit' => null,
            ...$attributes,
        ]);
    }

    private function checkout(array $payload = [], ?Branch $branch = null)
    {
        return $this->postJson('/api/v1/pos/checkout', $this->posSale([
            'service_uuids' => [$this->gel->uuid, $this->art->uuid],
            'payment_method' => 'cash',
            ...$payload,
        ], $branch));
    }

    public function test_a_percentage_coupon_discounts_the_bill_and_its_use_is_recorded_against_it(): void
    {
        $coupon = $this->coupon();
        $this->actingAsPosUser();

        $invoice = $this->checkout(['coupon_code' => ' welcome10 '])
            ->assertCreated()
            ->assertJsonPath('data.invoice.subtotal', 4000)
            ->assertJsonPath('data.invoice.discount_amount', 400)
            ->assertJsonPath('data.invoice.total', 3600)
            ->assertJsonPath('data.invoice.paid_amount', 3600)
            ->assertJsonPath('data.invoice.coupon.code', 'WELCOME10')
            ->assertJsonPath('data.invoice.coupon.discount_amount', 400)
            ->json('data.invoice');

        $this->assertSame(1, $coupon->fresh()->usage_count);
        $redemption = CouponRedemption::query()->sole();
        $this->assertSame(
            [Invoice::query()->where('uuid', $invoice['uuid'])->value('id'), $this->defaultBranch->id, Customer::query()->where('uuid', $invoice['customer']['uuid'])->value('id'), 'redeemed', 4000.0, 400.0],
            [$redemption->invoice_id, $redemption->branch_id, $redemption->customer_id, $redemption->status, (float) $redemption->order_amount, (float) $redemption->discount_applied],
        );
        // The service bookings carry what was actually charged.
        $this->assertSame(3600.0, (float) Booking::query()->sum('price'));
    }

    public function test_percentages_round_to_the_cent_and_the_max_discount_caps_them(): void
    {
        $this->coupon(['code' => 'ODD', 'discount_value' => 12.5]);
        $this->coupon(['code' => 'CAPPED', 'discount_value' => 50, 'max_discount' => 750]);
        $odd = Service::factory()->create(['price' => 333.33, 'discount_price' => null]);
        $this->actingAsPosUser();

        // 12.5% of 333.33 = 41.66625 → 41.67
        $this->checkout(['service_uuids' => [$odd->uuid], 'coupon_code' => 'ODD'])
            ->assertCreated()->assertJsonPath('data.invoice.discount_amount', 41.67)->assertJsonPath('data.invoice.total', 291.66);

        $this->checkout(['coupon_code' => 'CAPPED', 'idempotency_key' => (string) Str::uuid()])
            ->assertCreated()->assertJsonPath('data.invoice.discount_amount', 750)->assertJsonPath('data.invoice.total', 3250);
    }

    public function test_a_fixed_coupon_never_takes_off_more_than_what_it_applies_to(): void
    {
        // Tied to Nail Art (1000) only: a 5000 voucher takes off 1000, not the whole bill.
        $coupon = $this->coupon(['code' => 'ARTFREE', 'discount_type' => 'fixed', 'discount_value' => 5000]);
        $coupon->services()->sync([$this->art->id]);
        $this->actingAsPosUser();

        $this->checkout(['coupon_code' => 'ARTFREE'])
            ->assertCreated()->assertJsonPath('data.invoice.discount_amount', 1000)->assertJsonPath('data.invoice.total', 3000);

        // On a bill without Nail Art it applies to nothing.
        $this->checkout(['service_uuids' => [$this->gel->uuid], 'coupon_code' => 'ARTFREE', 'idempotency_key' => (string) Str::uuid()])
            ->assertStatus(422)->assertJsonValidationErrors(['coupon_code' => "Coupon ARTFREE doesn't apply to anything on this bill."]);
    }

    public function test_a_coupon_that_would_make_the_bill_free_is_refused(): void
    {
        $this->coupon(['code' => 'ALLOFF', 'discount_type' => 'fixed', 'discount_value' => 99999]);
        $this->actingAsPosUser();

        $this->checkout(['coupon_code' => 'ALLOFF'])->assertStatus(422)->assertJsonValidationErrors('coupon_code');

        $this->assertSame(0, Invoice::query()->count());
        $this->assertSame(0, Coupon::query()->sole()->usage_count);
    }

    public function test_the_till_can_preview_a_coupon_without_using_it(): void
    {
        $coupon = $this->coupon();
        $this->actingAsPosUser();

        $this->postJson('/api/v1/pos/coupons/check', ['code' => 'welcome10', 'service_uuids' => [$this->gel->uuid, $this->art->uuid]])
            ->assertOk()
            ->assertJsonPath('data.valid', true)
            ->assertJsonPath('data.discount_amount', 400)
            ->assertJsonPath('data.coupon.code', 'WELCOME10')
            ->assertJsonPath('data.coupon.discount_type', 'percentage');

        $this->postJson('/api/v1/pos/coupons/check', ['code' => 'NOPE', 'service_uuids' => [$this->gel->uuid]])
            ->assertOk()->assertJsonPath('data.valid', false)->assertJsonPath('data.reason', 'This coupon code does not exist.');

        $this->assertSame(0, $coupon->fresh()->usage_count);
        $this->assertDatabaseCount('coupon_redemptions', 0);
    }

    public function test_a_one_time_coupon_works_exactly_once(): void
    {
        $coupon = $this->coupon(['code' => 'ONCE', 'usage_limit' => 1]);
        $this->actingAsPosUser();

        $this->checkout(['coupon_code' => 'ONCE'])->assertCreated();

        $this->checkout(['coupon_code' => 'ONCE', 'phone' => '03111111112', 'idempotency_key' => (string) Str::uuid()])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['coupon_code' => 'This coupon has already been used.']);
        $this->postJson('/api/v1/pos/coupons/check', ['code' => 'ONCE', 'service_uuids' => [$this->gel->uuid]])
            ->assertJsonPath('data.valid', false)->assertJsonPath('data.reason', 'This coupon has already been used.');

        $this->assertSame(1, $coupon->fresh()->usage_count);
        $this->assertSame(1, Invoice::query()->count());
    }

    public function test_expired_future_inactive_and_unknown_coupons_are_refused_and_nothing_is_charged(): void
    {
        $this->coupon(['code' => 'OLD', 'starts_at' => now()->subMonth(), 'expires_at' => now()->subMinute()]);
        $this->coupon(['code' => 'SOON', 'starts_at' => now()->addMinute(), 'expires_at' => now()->addMonth()]);
        $this->coupon(['code' => 'OFF', 'status' => 'inactive']);
        $this->actingAsPosUser();

        foreach (['OLD' => 'This coupon has expired.', 'SOON' => 'This coupon is not active yet.', 'OFF' => 'This coupon is not active.', 'GHOST' => 'This coupon code does not exist.'] as $code => $reason) {
            $this->checkout(['coupon_code' => $code])->assertStatus(422)->assertJsonValidationErrors(['coupon_code' => $reason]);
        }

        $this->assertSame(0, Invoice::query()->count());
        $this->assertSame(0, Booking::query()->count());
        $this->assertSame(0, Customer::query()->count(), 'a refused sale leaves no client behind');
    }

    public function test_a_coupon_that_expires_between_preview_and_checkout_is_refused_at_checkout(): void
    {
        $this->coupon(['code' => 'LASTCALL', 'expires_at' => Carbon::now()->addMinute()]);
        $this->actingAsPosUser();

        $this->postJson('/api/v1/pos/coupons/check', ['code' => 'LASTCALL', 'service_uuids' => [$this->gel->uuid]])->assertJsonPath('data.valid', true);

        Carbon::setTestNow(now()->addMinutes(2));
        $this->checkout(['coupon_code' => 'LASTCALL'])->assertStatus(422)->assertJsonValidationErrors(['coupon_code' => 'This coupon has expired.']);
        Carbon::setTestNow();
    }

    public function test_the_per_client_limit_follows_the_phone_number_however_it_is_typed(): void
    {
        $this->coupon(['code' => 'ONEEACH', 'per_customer_limit' => 1]);
        $this->actingAsPosUser();

        $this->checkout(['coupon_code' => 'ONEEACH', 'phone' => '0300-1234567'])->assertCreated();
        $this->checkout(['coupon_code' => 'ONEEACH', 'phone' => '+92 300 1234567', 'idempotency_key' => (string) Str::uuid()])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['coupon_code' => 'This client has already used this coupon the maximum number of times.']);
        $this->postJson('/api/v1/pos/coupons/check', ['code' => 'ONEEACH', 'phone' => '923001234567', 'service_uuids' => [$this->gel->uuid]])
            ->assertJsonPath('data.valid', false);

        // Another client is unaffected.
        $this->checkout(['coupon_code' => 'ONEEACH', 'phone' => '03219876543', 'idempotency_key' => (string) Str::uuid()])->assertCreated();
    }

    public function test_a_coupon_limited_to_a_branch_only_works_there(): void
    {
        $city = Branch::factory()->create(['name' => 'City Branch', 'code' => 'CITY']);
        $coupon = $this->coupon(['code' => 'CITYONLY']);
        $coupon->branches()->sync([$city->id]);

        $this->actingAsPosUser($this->defaultBranch);
        $this->checkout(['coupon_code' => 'CITYONLY'])
            ->assertStatus(422)->assertJsonValidationErrors(['coupon_code' => "This coupon can't be used at Main Branch."]);

        $this->actingAsPosUser($city);
        $this->checkout(['coupon_code' => 'CITYONLY'], $city)->assertCreated()->assertJsonPath('data.invoice.discount_amount', 400);
        $this->assertSame($city->id, CouponRedemption::query()->sole()->branch_id);
    }

    public function test_a_coupon_cannot_be_topped_up_with_a_typed_discount(): void
    {
        $this->coupon();
        $this->actingAsPosUser();

        $this->checkout(['coupon_code' => 'WELCOME10', 'discount_percent' => 10])->assertStatus(422)->assertJsonValidationErrors('discount_percent');
        $this->checkout(['coupon_code' => 'WELCOME10', 'discount_amount' => 100])->assertStatus(422)->assertJsonValidationErrors('discount_amount');
        $this->assertSame(0, Invoice::query()->count());
    }

    public function test_voiding_the_bill_gives_the_coupon_use_back_and_keeps_the_record(): void
    {
        $coupon = $this->coupon(['code' => 'ONCE', 'usage_limit' => 1]);
        $this->actingAsBranchAdmin();

        $invoice = $this->checkout(['coupon_code' => 'ONCE'])->assertCreated()->json('data.invoice');
        $this->postJson("/api/v1/invoices/{$invoice['uuid']}/void", ['reason' => 'Rung up by mistake'])->assertOk();

        $this->assertSame(0, $coupon->fresh()->usage_count);
        $redemption = CouponRedemption::query()->sole();
        $this->assertSame('reversed', $redemption->status);
        $this->assertNotNull($redemption->reversed_at);

        // Usable again by the next (real) sale.
        $this->checkout(['coupon_code' => 'ONCE', 'idempotency_key' => (string) Str::uuid()])->assertCreated();
        $this->assertSame(1, $coupon->fresh()->usage_count);
    }

    public function test_a_retried_checkout_uses_the_coupon_once(): void
    {
        $coupon = $this->coupon(['code' => 'ONCE', 'usage_limit' => 1]);
        $this->actingAsPosUser();
        $payload = ['coupon_code' => 'ONCE', 'idempotency_key' => (string) Str::uuid()];

        $first = $this->checkout($payload)->assertCreated()->json('data.invoice.invoice_number');
        $this->checkout($payload)->assertCreated()->assertJsonPath('data.invoice.invoice_number', $first);

        $this->assertSame(1, $coupon->fresh()->usage_count);
        $this->assertSame(1, CouponRedemption::query()->count());
    }

    public function test_a_sale_that_fails_after_the_coupon_is_claimed_uses_nothing(): void
    {
        $coupon = $this->coupon(['code' => 'ONCE', 'usage_limit' => 1]);
        $this->actingAsPosUser();
        // The payment is the last step of a sale; make it fail.
        $this->mock(PaymentServiceInterface::class)->shouldReceive('record')->andThrow(new RuntimeException('card terminal offline'));

        $this->checkout(['coupon_code' => 'ONCE', 'phone' => '03334445556'])->assertStatus(500);

        $this->assertSame(0, $coupon->fresh()->usage_count);
        $this->assertDatabaseCount('coupon_redemptions', 0);
        $this->assertSame(0, Invoice::query()->withTrashed()->count());
        $this->assertSame(0, Booking::query()->count());
        $this->assertNull(Customer::query()->where('phone', '03334445556')->first());
    }

    /**
     * Two tills claiming the last use at once: the second's claim passed its
     * check before the first committed. The conditional increment refuses
     * it (the row lock prevents this on MySQL; this guard holds regardless).
     */
    public function test_the_last_use_of_a_coupon_cannot_be_recorded_twice(): void
    {
        $coupon = $this->coupon(['code' => 'LAST', 'usage_limit' => 1]);
        $customer = Customer::factory()->create();
        $invoice = Invoice::factory()->create(['branch_id' => $this->defaultBranch->id, 'customer_id' => $customer->id]);
        $coupons = app(CouponServiceInterface::class);
        $lines = [['service_id' => $this->gel->id, 'amount' => 3000.0]];

        $claim = $coupons->claimForBill('LAST', $this->defaultBranch, $customer, $lines);
        // Meanwhile the other till's sale commits the last use.
        DB::table('coupons')->where('code', 'LAST')->update(['usage_count' => 1]);

        try {
            $coupons->recordForInvoice($claim['coupon'], $invoice, $customer, 3000, $claim['discount']);
            $this->fail('The second use was recorded.');
        } catch (ValidationException $e) {
            $this->assertSame(['This coupon has reached its usage limit.'], $e->errors()['coupon_code']);
        }

        $this->assertSame(1, $coupon->fresh()->usage_count);
        $this->assertDatabaseCount('coupon_redemptions', 0);
    }

    public function test_an_appointment_checkout_takes_a_coupon_too(): void
    {
        $coupon = $this->coupon();
        $staff = Staff::factory()->create(['branch_id' => $this->defaultBranch->id]);
        $booking = Booking::factory()->create(['staff_id' => $staff->id, 'service_id' => $this->gel->id, 'price' => 3000, 'status' => 'approved']);
        $this->actingAsPosUser();

        $this->postJson('/api/v1/pos/coupons/check', ['code' => 'WELCOME10', 'appointment_uuid' => $booking->uuid])
            ->assertJsonPath('data.valid', true)->assertJsonPath('data.discount_amount', 300);

        $this->postJson("/api/v1/pos/appointments/{$booking->uuid}/checkout", ['coupon_code' => 'WELCOME10', 'payment_method' => 'card'])
            ->assertCreated()
            ->assertJsonPath('data.invoice.total', 2700)
            ->assertJsonPath('data.invoice.coupon.code', 'WELCOME10');

        $this->assertSame(1, $coupon->fresh()->usage_count);
        $this->assertSame(2700.0, (float) $booking->fresh()->price);
    }

    public function test_a_till_never_manages_coupons_and_the_super_admin_sees_their_history(): void
    {
        $coupon = $this->coupon();
        $this->actingAsPosUser();
        $invoice = $this->checkout(['coupon_code' => 'WELCOME10'])->assertCreated()->json('data.invoice');

        $this->getJson('/api/v1/coupons')->assertForbidden();
        $this->getJson("/api/v1/coupons/{$coupon->uuid}/redemptions")->assertForbidden();
        $this->postJson('/api/v1/coupons', ['code' => 'MINE', 'discount_type' => 'fixed', 'discount_value' => 100, 'status' => 'active'])->assertForbidden();

        $this->actingAsSuperAdmin();
        $this->getJson("/api/v1/coupons/{$coupon->uuid}/redemptions")
            ->assertOk()
            ->assertJsonPath('data.0.invoice.invoice_number', $invoice['invoice_number'])
            ->assertJsonPath('data.0.customer.name', 'Test Client')
            ->assertJsonPath('data.0.branch.name', 'Main Branch')
            ->assertJsonPath('data.0.discount_applied', 400)
            ->assertJsonPath('data.0.status', 'redeemed');

        // Deleting the coupon later never erases the history.
        $this->deleteJson("/api/v1/coupons/{$coupon->uuid}")->assertOk();
        $this->getJson("/api/v1/coupons/{$coupon->uuid}/redemptions")->assertOk()->assertJsonCount(1, 'data');
        $this->getJson("/api/v1/invoices/{$invoice['uuid']}")->assertJsonPath('data.coupon.code', 'WELCOME10');
    }

    public function test_a_branch_admin_makes_coupons_for_their_own_branch_only(): void
    {
        $main = $this->defaultBranch;
        $city = Branch::factory()->create(['code' => 'CITY', 'name' => 'City Branch']);
        $salon = $this->coupon(); // the Super Admin's WELCOME10, every branch
        $new = fn (string $code, array $extra = []) => $this->postJson('/api/v1/coupons', ['code' => $code, 'discount_type' => 'fixed', 'discount_value' => 300, 'status' => 'active', ...$extra]);

        // Main's admin makes one — it is Main's, and works only at Main, whatever was asked.
        $mainAdmin = $this->actingAsBranchAdmin($main);
        $mine = $new('MAIN300', ['branch_uuids' => [$city->uuid]])->assertCreated()
            ->assertJsonPath('data.owner_branch.name', 'Main Branch')
            ->assertJsonPath('data.branches.0.uuid', $main->uuid)
            ->assertJsonCount(1, 'data.branches')
            ->assertJsonPath('data.can_manage', true)
            ->json('data');

        // They see the salon's coupon too, but can't change or delete it.
        $list = collect($this->getJson('/api/v1/coupons')->assertOk()->json('data'))->keyBy('code');
        $this->assertSame([false, true], [$list['WELCOME10']['can_manage'], $list['MAIN300']['can_manage']]);
        $this->putJson("/api/v1/coupons/{$salon->uuid}", ['code' => 'WELCOME10', 'discount_type' => 'percentage', 'discount_value' => 90, 'status' => 'active'])->assertForbidden();
        $this->deleteJson("/api/v1/coupons/{$salon->uuid}")->assertForbidden();
        $this->assertSame(10.0, (float) $salon->fresh()->discount_value);

        // City's admin doesn't even see Main's coupon.
        $this->actingAsBranchAdmin($city);
        $this->assertSame(['WELCOME10'], collect($this->getJson('/api/v1/coupons')->json('data'))->pluck('code')->all());
        $this->getJson("/api/v1/coupons/{$mine['uuid']}")->assertNotFound();
        $this->putJson("/api/v1/coupons/{$mine['uuid']}", ['code' => 'MAIN300', 'discount_type' => 'fixed', 'discount_value' => 1, 'status' => 'active'])->assertNotFound();
        $this->deleteJson("/api/v1/coupons/{$mine['uuid']}")->assertNotFound();

        // At the till it works at Main only.
        $this->actingAsPosUser($city);
        $this->checkout(['coupon_code' => 'MAIN300'], $city)->assertStatus(422)->assertJsonValidationErrors('coupon_code');
        $this->checkout(['coupon_code' => 'WELCOME10', 'phone' => '0300 2223334'], $city)->assertCreated();
        $this->actingAsPosUser($main);
        $this->checkout(['coupon_code' => 'MAIN300'])->assertCreated()->assertJsonPath('data.invoice.discount_amount', 300);
        $this->checkout(['coupon_code' => 'WELCOME10', 'phone' => '0300 2223335'])->assertCreated();

        // Main's admin: its own coupon's uses, and only Main's uses of the salon's coupon.
        Sanctum::actingAs($mainAdmin, ['*']);
        $this->getJson("/api/v1/coupons/{$mine['uuid']}/redemptions")->assertOk()->assertJsonCount(1, 'data');
        $this->getJson("/api/v1/coupons/{$salon->uuid}/redemptions")->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.branch.name', 'Main Branch');
        // …and edits, deletes and restores its own.
        $this->putJson("/api/v1/coupons/{$mine['uuid']}", ['code' => 'MAIN300', 'discount_type' => 'fixed', 'discount_value' => 250, 'status' => 'active', 'branch_uuids' => []])
            ->assertOk()->assertJsonPath('data.discount_value', 250)->assertJsonCount(1, 'data.branches');
        $this->deleteJson("/api/v1/coupons/{$mine['uuid']}")->assertOk();
        $this->getJson('/api/v1/coupons/trashed')->assertOk()->assertJsonPath('data.0.code', 'MAIN300');
        $this->postJson("/api/v1/coupons/{$mine['uuid']}/restore")->assertOk();

        // The Super Admin sees and manages every coupon, a branch's included.
        $this->actingAsSuperAdmin();
        $all = collect($this->getJson('/api/v1/coupons')->json('data'))->keyBy('code');
        $this->assertSame([true, true], [$all['MAIN300']['can_manage'], $all['WELCOME10']['can_manage']]);
        $this->getJson("/api/v1/coupons/{$salon->uuid}/redemptions")->assertJsonCount(2, 'data');

        // A branch removed for good takes its own coupons with it.
        Coupon::forgetBranches([$main->id]);
        $this->assertSoftDeleted('coupons', ['code' => 'MAIN300']);
        $this->assertNull($salon->fresh()->deleted_at);
    }

    public function test_the_super_admin_names_a_coupon_and_limits_it_to_branches(): void
    {
        $city = Branch::factory()->create(['code' => 'CITY']);
        $this->actingAsSuperAdmin();

        $uuid = $this->postJson('/api/v1/coupons', [
            'code' => 'eid-2026', 'name' => 'Eid special', 'discount_type' => 'fixed', 'discount_value' => 500,
            'usage_limit' => 1, 'status' => 'active', 'branch_uuids' => [$city->uuid],
        ])->assertCreated()
            ->assertJsonPath('data.code', 'EID-2026')
            ->assertJsonPath('data.name', 'Eid special')
            ->assertJsonPath('data.branches.0.uuid', $city->uuid)
            ->json('data.uuid');

        $this->putJson("/api/v1/coupons/{$uuid}", [
            'code' => 'EID-2026', 'discount_type' => 'fixed', 'discount_value' => 500, 'status' => 'inactive', 'branch_uuids' => [],
        ])->assertOk()->assertJsonPath('data.status', 'inactive')->assertJsonCount(0, 'data.branches');

        $this->postJson('/api/v1/coupons', ['code' => 'ZERO', 'discount_type' => 'fixed', 'discount_value' => 0, 'status' => 'active'])
            ->assertStatus(422)->assertJsonValidationErrors('discount_value');
    }
}
