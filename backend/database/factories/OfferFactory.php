<?php

declare(strict_types=1);

namespace Database\Factories;

use App\Enums\DiscountType;
use App\Enums\OfferStatus;
use App\Models\Offer;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Carbon;
use Illuminate\Support\Str;

/** @extends Factory<Offer> */
class OfferFactory extends Factory
{
    protected $model = Offer::class;

    public function definition(): array
    {
        $name = ucfirst($this->faker->words(3, true)).' Offer';
        $starts = Carbon::instance($this->faker->dateTimeBetween('-1 month', '+2 months'));
        $discountType = $this->faker->randomElement(DiscountType::values());
        // "Fixed" is a PKR amount (scaled to this project's realistic salon
        // price range), "percentage" is currency-agnostic — they can't share
        // one value pool.
        $discountValue = $discountType === DiscountType::Fixed->value
            ? $this->faker->randomElement([200, 300, 500, 1000, 1500, 2000])
            : $this->faker->randomElement([10, 15, 20, 25, 50]);

        return [
            'name' => $name,
            'slug' => Str::slug($name).'-'.$this->faker->unique()->numberBetween(1000, 9999),
            'description' => $this->faker->sentence(15),
            'discount_type' => $discountType,
            'discount_value' => $discountValue,
            'starts_at' => $starts,
            'ends_at' => $starts->copy()->addDays($this->faker->numberBetween(7, 45)),
            'coupon_code' => strtoupper($this->faker->bothify('SAVE##??')),
            'usage_limit' => $this->faker->optional(0.6)->numberBetween(20, 200),
            'usage_count' => 0,
            'min_order_value' => $this->faker->optional(0.5)->randomElement([1000, 2000, 3000]),
            'status' => OfferStatus::Active->value,
            'is_featured' => false,
            'display_order' => 0,
            'cta_text' => 'Claim Offer',
            'cta_url' => null,
        ];
    }

    public function upcoming(): static
    {
        return $this->state(function () {
            $starts = Carbon::now()->addDays($this->faker->numberBetween(5, 20));

            return ['starts_at' => $starts, 'ends_at' => $starts->copy()->addDays(14)];
        });
    }

    public function expired(): static
    {
        return $this->state(function () {
            $ends = Carbon::now()->subDays($this->faker->numberBetween(1, 20));

            return ['starts_at' => $ends->copy()->subDays(14), 'ends_at' => $ends];
        });
    }

    public function inactive(): static
    {
        return $this->state(fn () => ['status' => OfferStatus::Inactive->value]);
    }
}
