<?php

declare(strict_types=1);

namespace Database\Factories;

use App\Enums\BookingStatus;
use App\Enums\PaymentStatus;
use App\Models\Booking;
use App\Models\Customer;
use App\Models\Service;
use App\Models\Staff;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Carbon;

/** @extends Factory<Booking> */
class BookingFactory extends Factory
{
    protected $model = Booking::class;

    public function definition(): array
    {
        $scheduledAt = Carbon::instance($this->faker->dateTimeBetween('+1 day', '+1 month'))->setTime(10, 0);

        return [
            'customer_id' => Customer::factory(),
            'staff_id' => Staff::factory(),
            'service_id' => Service::factory(),
            'scheduled_at' => $scheduledAt,
            'ends_at' => $scheduledAt->copy()->addMinutes(60),
            'status' => BookingStatus::Pending->value,
            'price' => $this->faker->randomElement([50, 85, 120]),
            'payment_status' => PaymentStatus::Unpaid->value,
            'notes' => null,
            // Last on purpose: attribute closures run in definition order, and
            // this one needs staff_id already resolved to an id. Follows the
            // staff member's branch, so a factory booking is never filed under
            // a different branch from the person doing it.
            'branch_id' => fn (array $attributes) => $attributes['staff_id']
                ? Staff::withoutGlobalScopes()->whereKey($attributes['staff_id'])->value('branch_id')
                : BranchFactory::defaultId(),
        ];
    }
}
