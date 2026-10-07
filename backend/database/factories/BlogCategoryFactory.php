<?php

declare(strict_types=1);

namespace Database\Factories;

use App\Enums\BlogCategoryStatus;
use App\Models\BlogCategory;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/** @extends Factory<BlogCategory> */
class BlogCategoryFactory extends Factory
{
    protected $model = BlogCategory::class;

    public function definition(): array
    {
        $name = ucfirst($this->faker->unique()->words(2, true));

        return [
            'name' => $name,
            'slug' => Str::slug($name).'-'.$this->faker->unique()->numberBetween(1000, 9999),
            'description' => $this->faker->sentence(12),
            'seo_title' => null,
            'seo_description' => null,
            'status' => BlogCategoryStatus::Published->value,
        ];
    }
}
