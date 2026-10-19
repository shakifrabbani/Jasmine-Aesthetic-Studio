<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Coupon;
use App\Models\CouponRedemption;
use App\Models\Service;
use App\Models\Staff;
use App\Models\User;
use App\Repositories\Eloquent\CouponRepository;
use App\Repositories\Interfaces\CouponRepositoryInterface;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Mockery;
use Tests\TestCase;

/**
 * A coupon's use count always agrees with its uses: after the data clean-up
 * commands, after a branch is removed, and under concurrent checkouts.
 */
class CouponUsageIntegrityTest extends TestCase
{
    use RefreshDatabase;

    private Branch $city;

    private Service $service;

    protected function setUp(): void
    {
        parent::setUp();

        $this->city = Branch::factory()->create(['name' => 'City Branch', 'code' => 'CITY']);
        $this->service = Service::factory()->create(['price' => 2000, 'discount_price' => null]);
    }

    private function coupon(array $attributes = []): Coupon
    {
        return Coupon::factory()->create([
            'code' => 'ONCE', 'discount_type' => 'fixed', 'discount_value' => 100, 'min_amount' => null,
            'max_discount' => null, 'usage_limit' => 1, 'per_customer_limit' => null, ...$attributes,
        ]);
    }

    private function sellWith(string $code, Branch $branch, string $phone = '03001234567')
    {
        $this->actingAsPosUser($branch);

        return $this->postJson('/api/v1/pos/checkout', $this->posSale([
            'service_uuids' => [$this->service->uuid], 'coupon_code' => $code, 'phone' => $phone,
            'idempotency_key' => (string) Str::uuid(),
        ], $branch));
    }

    // ---- M4: the clean-up commands -----------------------------------------

    public function test_clearing_test_data_makes_a_used_one_time_coupon_usable_again(): void
    {
        $coupon = $this->coupon();
        $this->sellWith('ONCE', $this->defaultBranch)->assertCreated();
        $this->assertSame(1, $coupon->fresh()->usage_count);

        $this->artisan('data:clear-test')->assertSuccessful();
        $this->assertSame(1, $coupon->fresh()->usage_count, 'a dry run changes nothing');

        $this->artisan('data:clear-test --force')->assertSuccessful();

        $this->assertSame(0, $coupon->fresh()->usage_count);
        $this->assertDatabaseCount('coupon_redemptions', 0);
        $this->sellWith('ONCE', $this->defaultBranch)->assertCreated();
    }

    public function test_a_fresh_start_resets_use_counts_and_switches_off_coupons_only_for_removed_branches(): void
    {
        $everywhere = $this->coupon();
        $cityOnly = $this->coupon(['code' => 'CITYONLY', 'usage_limit' => null]);
        $cityOnly->branches()->sync([$this->city->id]);
        $both = $this->coupon(['code' => 'BOTH', 'usage_limit' => null]);
        $both->branches()->sync([$this->city->id, $this->defaultBranch->id]);
        $this->sellWith('ONCE', $this->defaultBranch)->assertCreated();
        User::factory()->create(); // the Super Admin a fresh start always keeps

        $this->artisan('salon:fresh-start --keep-branch=MAIN --force')->assertSuccessful();

        $this->assertSame(0, $everywhere->fresh()->usage_count);
        // Without City it would have read as "every branch" — it's off instead.
        $this->assertSame('inactive', $cityOnly->fresh()->status->value);
        $this->assertSame(0, $cityOnly->branches()->count());
        $this->assertSame('active', $both->fresh()->status->value);
        $this->assertSame([$this->defaultBranch->id], $both->branches()->pluck('branches.id')->all());
    }

    public function test_purging_a_branch_takes_its_coupon_uses_and_never_widens_a_coupon(): void
    {
        $shared = $this->coupon(['code' => 'SHARED', 'usage_limit' => 5]);
        $cityOnly = $this->coupon(['code' => 'CITYONLY', 'usage_limit' => null]);
        $cityOnly->branches()->sync([$this->city->id]);
        Staff::factory()->create(['branch_id' => $this->city->id]);

        $this->sellWith('SHARED', $this->defaultBranch)->assertCreated();
        $this->sellWith('SHARED', $this->city, '03009999999')->assertCreated();
        $this->sellWith('CITYONLY', $this->city, '03008888888')->assertCreated();
        $this->assertSame(2, $shared->fresh()->usage_count);

        $this->artisan('branch:purge CITY --force')->assertSuccessful();

        $this->assertSame(1, $shared->fresh()->usage_count, "Main's use stands; City's went with its bills");
        $this->assertSame(1, CouponRedemption::query()->count());
        $this->assertSame($this->defaultBranch->id, CouponRedemption::query()->sole()->branch_id);
        $this->assertSame(0, $cityOnly->fresh()->usage_count);
        $this->assertSame('inactive', $cityOnly->fresh()->status->value);

        // And it stays refused at the branch that remains.
        $this->sellWith('CITYONLY', $this->defaultBranch, '03007777777')
            ->assertStatus(422)->assertJsonValidationErrors(['coupon_code' => 'This coupon is not active.']);
    }

    // ---- The per-client limit reads current uses at checkout ---------------

    /**
     * Under MySQL REPEATABLE READ a plain read inside the sale's transaction
     * answers from an older snapshot (proven against MySQL in the staging
     * run). The checkout must ask for a current (locking) read; the preview,
     * outside any transaction, needn't.
     */
    public function test_the_checkout_counts_a_clients_uses_with_a_current_read(): void
    {
        $coupon = $this->coupon(['code' => 'ONEEACH', 'usage_limit' => null, 'per_customer_limit' => 1]);
        $repository = Mockery::mock(CouponRepository::class, [new Coupon])->makePartial();
        $this->app->instance(CouponRepositoryInterface::class, $repository);

        $this->sellWith('ONEEACH', $this->defaultBranch)->assertCreated();
        $repository->shouldReceive('countCustomerRedemptions')->once()->with($coupon->id, Mockery::type('int'), true)->passthru();
        $this->sellWith('ONEEACH', $this->defaultBranch)
            ->assertStatus(422)
            ->assertJsonValidationErrors(['coupon_code' => 'This client has already used this coupon the maximum number of times.']);

        $repository->shouldReceive('countCustomerRedemptions')->once()->with($coupon->id, Mockery::type('int'), false)->passthru();
        $this->postJson('/api/v1/pos/coupons/check', ['code' => 'ONEEACH', 'phone' => '03001234567', 'service_uuids' => [$this->service->uuid]])
            ->assertJsonPath('data.valid', false);
    }
}
