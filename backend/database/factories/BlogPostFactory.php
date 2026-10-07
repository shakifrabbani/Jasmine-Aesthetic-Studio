<?php

declare(strict_types=1);

namespace Database\Factories;

use App\Enums\BlogPostStatus;
use App\Models\BlogCategory;
use App\Models\BlogPost;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Carbon;
use Illuminate\Support\Str;

/** @extends Factory<BlogPost> */
class BlogPostFactory extends Factory
{
    protected $model = BlogPost::class;

    public function definition(): array
    {
        $title = ucfirst($this->faker->sentence(6));

        return [
            'title' => $title,
            'slug' => Str::slug($title).'-'.$this->faker->unique()->numberBetween(1000, 9999),
            'excerpt' => $this->faker->sentence(20),
            'content' => '<p>'.implode('</p><p>', $this->faker->paragraphs(4)).'</p>',
            // Reuses an existing seeded admin user / blog category when one
            // is available, same reasoning as TestimonialFactory — falls
            // back to fabricating one for a fresh, empty test database.
            'author_id' => fn () => User::query()->inRandomOrder()->value('id') ?? User::factory()->create()->id,
            'blog_category_id' => fn () => BlogCategory::query()->inRandomOrder()->value('id') ?? BlogCategory::factory()->create()->id,
            'status' => BlogPostStatus::Published->value,
            'publish_date' => Carbon::now()->subDays($this->faker->numberBetween(0, 60)),
            'seo_title' => null,
            'seo_description' => null,
            'seo_keywords' => null,
            'canonical_url' => null,
            'og_title' => null,
            'og_description' => null,
            'is_featured' => false,
            'display_order' => 0,
        ];
    }

    public function draft(): static
    {
        return $this->state(fn () => ['status' => BlogPostStatus::Draft->value, 'publish_date' => null]);
    }

    public function scheduled(): static
    {
        return $this->state(fn () => [
            'status' => BlogPostStatus::Scheduled->value,
            'publish_date' => Carbon::now()->addDays($this->faker->numberBetween(1, 30)),
        ]);
    }
}
