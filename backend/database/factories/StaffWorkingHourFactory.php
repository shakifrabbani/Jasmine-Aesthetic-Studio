<?php

declare(strict_types=1);

namespace Database\Factories;

use App\Models\Staff;
use App\Models\StaffWorkingHour;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<StaffWorkingHour> */
class StaffWorkingHourFactory extends Factory
{
    protected $model = StaffWorkingHour::class;

    public function definition(): array
    {
        return [
            'staff_id' => Staff::factory(),
            'day_of_week' => $this->faker->numberBetween(0, 6),
            'start_time' => '09:00:00',
            'end_time' => '17:00:00',
            'break_start' => '12:00:00',
            'break_end' => '13:00:00',
            'is_available' => true,
        ];
    }
}
