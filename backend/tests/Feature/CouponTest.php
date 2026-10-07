<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\Coupon;
use App\Models\Customer;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class CouponTest extends TestCase
{
    use RefreshDatabase;

    private function actingAsAdmin(): User
    {
        $user = User::factory()->create();
        Sanctum::actingAs($user, ['*']);

        return $user;
    }

    public function test_guest_cannot_list_coupons(): void
    {
        $this->getJson('/api/v1/coupons')->assertStatus(401);
    }

    public function test_admin_can_create_a_coupon_and_the_code_is_uppercased(): void
    {
        $this->actingAsAdmin();

        $this->postJson('/api/v1/coupons', [
            'code' => 'save20',
            'discount_type' => 'percentage',
            'discount_value' => 20,
            'status' => 'active',
        ])->assertStatus(201)->assertJsonPath('data.code', 'SAVE20');

        $this->assertDatabaseHas('coupons', ['code' => 'SAVE20']);
    }

    public function test_percentage_discount_cannot_exceed_100(): void
    {
        $this->actingAsAdmin();

        $this->postJson('/api/v1/coupons', [
            'code' => 'TOOMUCH',
            'discount_type' => 'percentage',
            'discount_value' => 200,
            'status' => 'active',
        ])->assertStatus(422)->assertJsonValidationErrors(['discount_value']);
    }

    /** The explicit "test coupon expiration" requirement. */
    public function test_an_expired_coupon_fails_validation(): void
    {
        Coupon::factory()->create([
            'code' => 'EXPIRED10',
            'starts_at' => Carbon::now()->subMonth(),
            'expires_at' => Carbon::now()->subDay(),
        ]);

        $this->actingAsAdmin();

        $response = $this->postJson('/api/v1/coupons/validate', ['code' => 'EXPIRED10'])->assertStatus(200);

        $response->assertJsonPath('data.valid', false)
            ->assertJsonPath('data.reason', 'This coupon has expired.');
    }

    public function test_a_coupon_before_its_start_date_fails_validation(): void
    {
        Coupon::factory()->create([
            'code' => 'FUTURE10',
            'starts_at' => Carbon::now()->addWeek(),
            'expires_at' => Carbon::now()->addMonth(),
        ]);

        $this->actingAsAdmin();

        $this->postJson('/api/v1/coupons/validate', ['code' => 'FUTURE10'])
            ->assertJsonPath('data.valid', false)
            ->assertJsonPath('data.reason', 'This coupon is not active yet.');
    }

    public function test_an_inactive_coupon_fails_validation(): void
    {
        Coupon::factory()->inactive()->create(['code' => 'OFFCODE']);
        $this->actingAsAdmin();

        $this->postJson('/api/v1/coupons/validate', ['code' => 'OFFCODE'])
            ->assertJsonPath('data.valid', false)
            ->assertJsonPath('data.reason', 'This coupon is not active.');
    }

    public function test_an_unknown_code_fails_validation(): void
    {
        $this->actingAsAdmin();

        $this->postJson('/api/v1/coupons/validate', ['code' => 'DOESNOTEXIST'])
            ->assertJsonPath('data.valid', false)
            ->assertJsonPath('data.reason', 'This coupon code does not exist.');
    }

    public function test_an_order_below_the_minimum_amount_fails_validation(): void
    {
        Coupon::factory()->create(['code' => 'MIN50', 'min_amount' => 50]);
        $this->actingAsAdmin();

        $this->postJson('/api/v1/coupons/validate', ['code' => 'MIN50', 'order_amount' => 20])
            ->assertJsonPath('data.valid', false);
    }

    public function test_a_valid_coupon_computes_the_correct_discount_and_respects_the_max_cap(): void
    {
        Coupon::factory()->create([
            'code' => 'CAP30',
            'discount_type' => 'percentage',
            'discount_value' => 20,
            'max_discount' => 30,
            'min_amount' => null,
        ]);
        $this->actingAsAdmin();

        // 20% of 200 = 40, but capped at 30.
        $this->postJson('/api/v1/coupons/validate', ['code' => 'CAP30', 'order_amount' => 200])
            ->assertJsonPath('data.valid', true)
            ->assertJsonPath('data.discount_amount', 30);
    }

    /** The explicit "prevent expired coupons / validate usage limits" requirement. */
    public function test_a_coupon_stops_working_once_its_usage_limit_is_reached(): void
    {
        $coupon = Coupon::factory()->create(['code' => 'LIMIT2', 'usage_limit' => 2, 'min_amount' => null]);
        $this->actingAsAdmin();

        $this->postJson('/api/v1/coupons/redeem', ['code' => 'LIMIT2', 'order_amount' => 100])->assertJsonPath('data.valid', true);
        $this->postJson('/api/v1/coupons/redeem', ['code' => 'LIMIT2', 'order_amount' => 100])->assertJsonPath('data.valid', true);

        $third = $this->postJson('/api/v1/coupons/redeem', ['code' => 'LIMIT2', 'order_amount' => 100]);
        $third->assertJsonPath('data.valid', false)
            ->assertJsonPath('data.reason', 'This coupon has reached its usage limit.');

        $this->assertSame(2, $coupon->fresh()->usage_count);
    }

    public function test_redeeming_records_a_redemption_and_increments_usage_count(): void
    {
        $coupon = Coupon::factory()->create(['code' => 'TRACKME', 'min_amount' => null]);
        $this->actingAsAdmin();

        $this->postJson('/api/v1/coupons/redeem', ['code' => 'TRACKME', 'order_amount' => 80])
            ->assertJsonPath('data.valid', true);

        $this->assertSame(1, $coupon->fresh()->usage_count);
        $this->assertDatabaseHas('coupon_redemptions', ['coupon_id' => $coupon->id, 'order_amount' => 80]);
    }

    public function test_validating_does_not_record_a_redemption(): void
    {
        $coupon = Coupon::factory()->create(['code' => 'DRYRUN', 'min_amount' => null]);
        $this->actingAsAdmin();

        $this->postJson('/api/v1/coupons/validate', ['code' => 'DRYRUN', 'order_amount' => 80])
            ->assertJsonPath('data.valid', true);

        $this->assertSame(0, $coupon->fresh()->usage_count);
        $this->assertDatabaseCount('coupon_redemptions', 0);
    }

    public function test_a_customer_cannot_exceed_their_per_customer_redemption_limit(): void
    {
        // min_amount explicitly nulled — CouponFactory randomizes it, and a
        // stray 100/150 would fail these $50 orders on that check instead
        // of the per-customer-limit check this test actually targets.
        $coupon = Coupon::factory()->create(['code' => 'ONEEACH', 'per_customer_limit' => 1, 'usage_limit' => null, 'min_amount' => null]);
        $customer = Customer::factory()->create();
        $this->actingAsAdmin();

        $this->postJson('/api/v1/coupons/redeem', ['code' => 'ONEEACH', 'customer_uuid' => $customer->uuid, 'order_amount' => 50])
            ->assertJsonPath('data.valid', true);

        $second = $this->postJson('/api/v1/coupons/redeem', ['code' => 'ONEEACH', 'customer_uuid' => $customer->uuid, 'order_amount' => 50]);
        $second->assertJsonPath('data.valid', false)
            ->assertJsonPath('data.reason', 'You have already used this coupon the maximum number of times.');

        // A different customer is unaffected by the first customer's usage.
        $otherCustomer = Customer::factory()->create();
        $this->postJson('/api/v1/coupons/redeem', ['code' => 'ONEEACH', 'customer_uuid' => $otherCustomer->uuid, 'order_amount' => 50])
            ->assertJsonPath('data.valid', true);
    }

    public function test_admin_can_soft_delete_and_restore_a_coupon(): void
    {
        $this->actingAsAdmin();
        $coupon = Coupon::factory()->create();

        $this->deleteJson("/api/v1/coupons/{$coupon->uuid}")->assertStatus(200);
        $this->assertSoftDeleted('coupons', ['uuid' => $coupon->uuid]);

        $this->postJson("/api/v1/coupons/{$coupon->uuid}/restore")->assertStatus(200);
        $this->assertDatabaseHas('coupons', ['uuid' => $coupon->uuid, 'deleted_at' => null]);
    }

    public function test_coupons_can_be_searched_by_code(): void
    {
        Coupon::factory()->create(['code' => 'FINDME123']);
        Coupon::factory()->create(['code' => 'OTHERCODE']);
        $this->actingAsAdmin();

        $response = $this->getJson('/api/v1/coupons?search=FINDME')->assertStatus(200);

        $this->assertSame(1, $response->json('meta.total'));
        $this->assertSame('FINDME123', $response->json('data.0.code'));
    }
}
