<?php

declare(strict_types=1);

namespace Database\Factories;

use App\Enums\FaqStatus;
use App\Models\Faq;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<Faq> */
class FaqFactory extends Factory
{
    protected $model = Faq::class;

    public function definition(): array
    {
        return [
            'question' => ucfirst($this->faker->sentence(8, true)).'?',
            'answer' => $this->faker->paragraph(3),
            'category' => $this->faker->randomElement(['General', 'Booking', 'Pricing', 'Services']),
            'display_order' => 0,
            'status' => FaqStatus::Published->value,
            'is_featured' => false,
        ];
    }
}
