<?php

declare(strict_types=1);

namespace Database\Factories;

use App\Enums\CmsStatus;
use App\Models\HeroSlide;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<HeroSlide> */
class HeroSlideFactory extends Factory
{
    protected $model = HeroSlide::class;

    public function definition(): array
    {
        return [
            'badge_text' => $this->faker->randomElement(['Luxury Redefined', 'New Season', 'Book Today']),
            'heading' => $this->faker->words(3, true),
            'highlighted_heading' => $this->faker->word(),
            'description' => $this->faker->sentence(15),
            'primary_button_text' => 'Book Now',
            'primary_button_link' => '/book',
            'secondary_button_text' => 'Our Services',
            'secondary_button_link' => '/services',
            'hero_image_path' => null,
            'background_image_path' => null,
            'display_order' => 0,
            'status' => CmsStatus::Active->value,
        ];
    }
}
