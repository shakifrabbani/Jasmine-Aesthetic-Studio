<?php

declare(strict_types=1);

namespace Database\Factories;

use App\Enums\ReviewStatus;
use App\Models\Booking;
use App\Models\Customer;
use App\Models\Review;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<Review> */
class ReviewFactory extends Factory
{
    protected $model = Review::class;

    public function definition(): array
    {
        // Prefers an existing seeded booking/customer (same reasoning as
        // TestimonialFactory) — no BookingFactory exists, so in a fresh test
        // database there's simply no booking to link, but a customer is
        // still required, hence the CustomerFactory fallback.
        $booking = Booking::query()->inRandomOrder()->first();

        return [
            'customer_id' => $booking?->customer_id ?? Customer::query()->inRandomOrder()->value('id') ?? Customer::factory()->create()->id,
            'booking_id' => $booking?->id,
            'rating' => $this->faker->numberBetween(3, 5),
            'comment' => $this->faker->sentence(12),
            'status' => ReviewStatus::Pending->value,
        ];
    }

    public function approved(): static
    {
        return $this->state(fn () => ['status' => ReviewStatus::Approved->value]);
    }

    public function withReply(): static
    {
        return $this->state(fn () => [
            'status' => ReviewStatus::Approved->value,
            'admin_reply' => $this->faker->sentence(10),
            'replied_at' => now(),
        ]);
    }
}
