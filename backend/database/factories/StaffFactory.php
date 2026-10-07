<?php

declare(strict_types=1);

namespace Database\Factories;

use App\Enums\StaffStatus;
use App\Models\Staff;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<Staff> */
class StaffFactory extends Factory
{
    protected $model = Staff::class;

    public function definition(): array
    {
        return [
            'branch_id' => fn () => BranchFactory::defaultId(),
            'name' => $this->faker->name(),
            'email' => $this->faker->unique()->safeEmail(),
            'phone' => '+923'.$this->faker->numerify('#########'),
            'designation' => $this->faker->randomElement(['Senior Nail Technician', 'Nail Artist', 'Nail Technician', 'Pedicure Specialist']),
            'hired_at' => $this->faker->dateTimeBetween('-3 years', '-1 month')->format('Y-m-d'),
            'experience_years' => $this->faker->numberBetween(1, 15),
            'salary' => $this->faker->randomElement([40000, 50000, 60000, 75000]),
            'specialization' => $this->faker->words(2, true),
            'working_hours_start' => '09:00:00',
            'working_hours_end' => '17:00:00',
            'status' => StaffStatus::Active->value,
        ];
    }
}
