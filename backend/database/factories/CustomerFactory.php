<?php

declare(strict_types=1);

namespace Database\Factories;

use App\Models\Customer;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<Customer> */
class CustomerFactory extends Factory
{
    protected $model = Customer::class;

    public function definition(): array
    {
        return [
            'name' => $this->faker->name(),
            'phone' => '+9715'.$this->faker->numerify('########'),
            'email' => $this->faker->unique()->safeEmail(),
            'notes' => null,
            'membership_tier' => 'none',
            'reward_points' => 0,
        ];
    }
}
