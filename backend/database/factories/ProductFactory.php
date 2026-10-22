<?php

declare(strict_types=1);

namespace Database\Factories;

use App\Models\Branch;
use App\Models\Product;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<Product> */
class ProductFactory extends Factory
{
    protected $model = Product::class;

    public function definition(): array
    {
        return [
            'name' => ucfirst($this->faker->unique()->words(2, true)),
            'sku' => null,
            'price' => $this->faker->randomElement([50, 120, 250, 800]),
            'track_stock' => true,
            'stock_quantity' => 20,
            'low_stock_threshold' => null,
            'is_active' => true,
        ];
    }

    /** Sold at (and shelved in) $branch. */
    public function forBranch(Branch $branch): static
    {
        return $this->state(fn (array $attributes) => ['branch_id' => $branch->getKey()]);
    }

    public function stock(int $quantity): static
    {
        return $this->state(fn (array $attributes) => ['stock_quantity' => $quantity]);
    }

    /** Sold without counting units. */
    public function untracked(): static
    {
        return $this->state(fn (array $attributes) => ['track_stock' => false, 'stock_quantity' => 0]);
    }
}
