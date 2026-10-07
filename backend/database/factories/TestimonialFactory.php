<?php

declare(strict_types=1);

namespace Database\Factories;

use App\Enums\TestimonialStatus;
use App\Models\Customer;
use App\Models\Testimonial;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<Testimonial> */
class TestimonialFactory extends Factory
{
    protected $model = Testimonial::class;

    public function definition(): array
    {
        return [
            // Reuses an existing seeded customer when one is available (the
            // dev DB always has ~60 from DemoDataSeeder, and reseeding
            // shouldn't silently add more) — falls back to fabricating one
            // via CustomerFactory for a fresh, empty test database.
            'customer_id' => fn () => Customer::query()->inRandomOrder()->value('id') ?? Customer::factory()->create()->id,
            'content' => $this->faker->paragraph(3),
            'rating' => $this->faker->numberBetween(4, 5),
            'position' => $this->faker->optional(0.6)->randomElement(['Regular Client', 'First-time Visitor', 'VIP Member']),
            'is_featured' => false,
            'display_order' => 0,
            'is_published' => false,
            'status' => TestimonialStatus::Pending->value,
        ];
    }

    public function approved(): static
    {
        return $this->state(fn () => ['status' => TestimonialStatus::Approved->value]);
    }

    public function published(): static
    {
        return $this->state(fn () => ['status' => TestimonialStatus::Approved->value, 'is_published' => true]);
    }
}
