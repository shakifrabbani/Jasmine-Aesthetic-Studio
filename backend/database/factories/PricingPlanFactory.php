<?php

declare(strict_types=1);

namespace Database\Factories;

use App\Enums\BillingPeriod;
use App\Enums\PricingPlanStatus;
use App\Models\PricingPlan;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/** @extends Factory<PricingPlan> */
class PricingPlanFactory extends Factory
{
    protected $model = PricingPlan::class;

    public function definition(): array
    {
        $name = $this->faker->unique()->randomElement(['Starter', 'Essential', 'Professional', 'Premium', 'Elite', 'VIP']).' Plan';

        return [
            'name' => $name,
            'slug' => Str::slug($name).'-'.$this->faker->unique()->numberBetween(1000, 9999),
            'short_description' => $this->faker->sentence(8),
            'description' => '<p>'.implode('</p><p>', $this->faker->paragraphs(2)).'</p>',
            'price' => $this->faker->randomElement([2999, 4999, 7999, 12999, 19999, 29999]),
            'billing_period' => $this->faker->randomElement(BillingPeriod::values()),
            'currency' => 'PKR',
            'features' => collect(range(1, $this->faker->numberBetween(3, 6)))
                ->map(fn () => ucfirst($this->faker->words(3, true)))
                ->all(),
            'is_popular' => false,
            'badge_text' => null,
            'cta_text' => 'Get Started',
            'cta_url' => null,
            'display_order' => 0,
            'status' => PricingPlanStatus::Published->value,
            'is_featured' => false,
            'seo_title' => null,
            'seo_description' => null,
        ];
    }

    public function popular(): static
    {
        return $this->state(fn () => ['is_popular' => true, 'badge_text' => 'Most Popular']);
    }

    public function draft(): static
    {
        return $this->state(fn () => ['status' => PricingPlanStatus::Draft->value]);
    }
}
