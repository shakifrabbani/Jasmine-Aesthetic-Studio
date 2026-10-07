<?php

declare(strict_types=1);

namespace Database\Factories;

use App\Enums\CmsStatus;
use App\Enums\FeatureGroup;
use App\Models\FeatureItem;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<FeatureItem> */
class FeatureItemFactory extends Factory
{
    protected $model = FeatureItem::class;

    public function definition(): array
    {
        return [
            'group' => FeatureGroup::WhyChooseUs->value,
            'icon' => $this->faker->randomElement(['sparkles', 'award', 'heart', 'shield-check']),
            'title' => $this->faker->words(3, true),
            'description' => $this->faker->sentence(12),
            'display_order' => 0,
            'status' => CmsStatus::Active->value,
        ];
    }
}
