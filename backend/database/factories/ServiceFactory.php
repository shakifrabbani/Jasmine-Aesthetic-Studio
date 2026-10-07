<?php

declare(strict_types=1);

namespace Database\Factories;

use App\Enums\ServiceStatus;
use App\Models\Branch;
use App\Models\Service;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/** @extends Factory<Service> */
class ServiceFactory extends Factory
{
    protected $model = Service::class;

    public function definition(): array
    {
        $name = ucfirst($this->faker->unique()->words(2, true));

        return [
            'name' => $name,
            'slug' => Str::slug($name).'-'.$this->faker->unique()->numberBetween(1000, 9999),
            'category' => $this->faker->randomElement(['Hair', 'Nails', 'Spa', 'Facial']),
            'description' => $this->faker->sentence(10),
            'price' => $this->faker->randomElement([50, 100, 150, 200]),
            'duration_minutes' => $this->faker->randomElement([30, 45, 60, 90]),
            'is_featured' => false,
            'status' => ServiceStatus::Published->value,
        ];
    }

    /** An item only $branch offers (not on the salon menu). */
    public function forBranch(Branch $branch): static
    {
        return $this->state(fn (array $attributes) => ['branch_id' => $branch->getKey()]);
    }
}
