<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\Coupon;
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

    /**
     * A coupon is only ever used up by the bill it discounts (POS checkout —
     * see PosCouponTest for limits, per-client limits and concurrency). There
     * is no endpoint that burns a use on its own.
     */
    public function test_there_is_no_standalone_redeem_endpoint(): void
    {
        $coupon = Coupon::factory()->create(['code' => 'NOREDEEM', 'min_amount' => null]);
        $this->actingAsAdmin();

        $status = $this->postJson('/api/v1/coupons/redeem', ['code' => 'NOREDEEM', 'order_amount' => 100])->status();
        $this->assertContains($status, [404, 405], 'no such endpoint');

        $this->assertSame(0, $coupon->fresh()->usage_count);
        $this->assertDatabaseCount('coupon_redemptions', 0);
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
