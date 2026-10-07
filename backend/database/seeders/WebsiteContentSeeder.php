<?php

declare(strict_types=1);

namespace Database\Seeders;

use App\Models\BlogCategory;
use App\Models\BlogPost;
use App\Models\BlogTag;
use App\Models\Faq;
use App\Models\Media;
use App\Models\MediaFolder;
use App\Models\User;
use Illuminate\Database\Seeder;

/**
 * Demo data for the Website Content Management module (blog, FAQ, media
 * library). Truncates first, same as DemoDataSeeder/ContentMarketingSeeder,
 * so it's safe to re-run. Gallery is deliberately untouched here — it
 * already has its own seed path from Module 9 and this module only extends
 * its schema, not its demo data.
 */
class WebsiteContentSeeder extends Seeder
{
    public function run(): void
    {
        BlogPost::query()->forceDelete();
        BlogTag::query()->forceDelete();
        BlogCategory::query()->forceDelete();
        Faq::query()->forceDelete();
        Media::query()->forceDelete();
        MediaFolder::query()->forceDelete();

        $categories = BlogCategory::factory()->count(4)->create();
        $tags = BlogTag::factory()->count(8)->create();

        BlogPost::factory()->count(8)->create([
            'blog_category_id' => fn () => $categories->random()->id,
        ])->each(fn (BlogPost $post) => $post->tags()->attach($tags->random(random_int(1, 3))->pluck('id')));

        BlogPost::factory()->draft()->count(2)->create(['blog_category_id' => fn () => $categories->random()->id]);
        BlogPost::factory()->scheduled()->count(2)->create(['blog_category_id' => fn () => $categories->random()->id]);
        BlogPost::factory()->count(2)->create(['is_featured' => true, 'blog_category_id' => fn () => $categories->random()->id]);

        Faq::factory()->count(4)->create(['category' => 'General']);
        Faq::factory()->count(3)->create(['category' => 'Booking']);
        Faq::factory()->count(3)->create(['category' => 'Pricing', 'is_featured' => true]);

        $folders = MediaFolder::factory()->count(3)->sequence(
            ['name' => 'Marketing'],
            ['name' => 'Blog'],
            ['name' => 'Social Media'],
        )->create();

        $admin = User::query()->first();
        Media::factory()->count(6)->create(['folder_id' => fn () => $folders->random()->id, 'uploaded_by' => $admin?->id]);
        Media::factory()->count(3)->create(['folder_id' => null, 'uploaded_by' => $admin?->id]); // unfiled
    }
}
