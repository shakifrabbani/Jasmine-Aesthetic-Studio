<?php

declare(strict_types=1);

namespace Database\Factories;

use App\Enums\CouponStatus;
use App\Enums\DiscountType;
use App\Models\Coupon;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Carbon;

/** @extends Factory<Coupon> */
class CouponFactory extends Factory
{
    protected $model = Coupon::class;

    public function definition(): array
    {
        $type = $this->faker->randomElement(DiscountType::values());

        return [
            'code' => strtoupper($this->faker->unique()->bothify('LUX-????##')),
            'discount_type' => $type,
            'discount_value' => $type === DiscountType::Percentage->value
                ? $this->faker->randomElement([10, 15, 20, 25])
                : $this->faker->randomElement([500, 1000, 2000]),
            'min_amount' => $this->faker->optional(0.5)->randomElement([1000, 2000, 3000]),
            'max_discount' => $type === DiscountType::Percentage->value ? $this->faker->randomElement([2000, 3000, 4000]) : null,
            'starts_at' => Carbon::now()->subDays(5),
            'expires_at' => Carbon::now()->addMonths(2),
            'usage_limit' => $this->faker->optional(0.7)->numberBetween(50, 500),
            'usage_count' => 0,
            'per_customer_limit' => $this->faker->optional(0.6)->numberBetween(1, 3),
            'status' => CouponStatus::Active->value,
        ];
    }

    public function expired(): static
    {
        return $this->state(fn () => [
            'starts_at' => Carbon::now()->subMonths(3),
            'expires_at' => Carbon::now()->subDays(5),
        ]);
    }

    public function inactive(): static
    {
        return $this->state(fn () => ['status' => CouponStatus::Inactive->value]);
    }
}
