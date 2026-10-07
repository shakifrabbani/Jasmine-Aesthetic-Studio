<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\BlogCategory;
use App\Models\BlogPost;
use App\Models\BlogTag;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class BlogPostTest extends TestCase
{
    use RefreshDatabase;

    private function actingAsAdmin(): User
    {
        $user = User::factory()->create();
        Sanctum::actingAs($user, ['*']);

        return $user;
    }

    public function test_guest_cannot_list_blog_posts(): void
    {
        $this->getJson('/api/v1/blog-posts')->assertStatus(401);
    }

    public function test_admin_can_create_a_post_and_new_tags_are_created_on_the_fly(): void
    {
        $admin = $this->actingAsAdmin();

        $response = $this->postJson('/api/v1/blog-posts', [
            'title' => 'How to Choose a Salon',
            'content' => '<p>Some advice.</p>',
            'status' => 'published',
            'tag_names' => ['Tips', 'Salon Care'],
        ]);

        $response->assertStatus(201)
            ->assertJsonPath('data.title', 'How to Choose a Salon')
            ->assertJsonPath('data.slug', 'how-to-choose-a-salon')
            ->assertJsonPath('data.author.uuid', $admin->uuid)
            ->assertJsonCount(2, 'data.tags');

        $this->assertDatabaseHas('blog_tags', ['name' => 'Tips']);
        $this->assertDatabaseHas('blog_tags', ['name' => 'Salon Care']);
    }

    public function test_creating_a_post_requires_a_title(): void
    {
        $this->actingAsAdmin();

        $this->postJson('/api/v1/blog-posts', ['status' => 'published'])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['title']);
    }

    public function test_a_scheduled_post_requires_a_publish_date(): void
    {
        $this->actingAsAdmin();

        $this->postJson('/api/v1/blog-posts', ['title' => 'Coming Soon', 'status' => 'scheduled'])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['publish_date']);
    }

    public function test_a_scheduled_post_past_its_publish_date_is_flagged_as_due(): void
    {
        $this->actingAsAdmin();
        $post = BlogPost::factory()->scheduled()->create(['publish_date' => now()->subDay()]);

        $this->getJson("/api/v1/blog-posts/{$post->uuid}")->assertJsonPath('data.is_due', true);

        $future = BlogPost::factory()->scheduled()->create(['publish_date' => now()->addWeek()]);
        $this->getJson("/api/v1/blog-posts/{$future->uuid}")->assertJsonPath('data.is_due', false);
    }

    public function test_admin_can_create_a_post_with_a_featured_image(): void
    {
        Storage::fake('public');
        $this->actingAsAdmin();

        $response = $this->post('/api/v1/blog-posts', [
            'title' => 'A Post With A Photo',
            'status' => 'draft',
            'featured_image' => UploadedFile::fake()->image('cover.jpg', 1200, 630),
        ]);

        $response->assertStatus(201);
        $path = $response->json('data.featured_image_path');
        Storage::disk('public')->assertExists($path);
    }

    public function test_reusing_an_existing_tag_name_does_not_create_a_duplicate(): void
    {
        $this->actingAsAdmin();
        BlogTag::factory()->create(['name' => 'Bridal', 'slug' => 'bridal']);

        $this->postJson('/api/v1/blog-posts', [
            'title' => 'Bridal Season Tips',
            'status' => 'draft',
            'tag_names' => ['Bridal'],
        ])->assertStatus(201);

        $this->assertSame(1, BlogTag::where('slug', 'bridal')->count());
    }

    public function test_admin_can_update_a_post(): void
    {
        $this->actingAsAdmin();
        $post = BlogPost::factory()->create(['title' => 'Old Title']);

        $this->putJson("/api/v1/blog-posts/{$post->uuid}", [
            'title' => 'New Title',
            'status' => $post->status->value,
        ])->assertStatus(200)->assertJsonPath('data.title', 'New Title');
    }

    public function test_admin_can_soft_delete_and_restore_a_post(): void
    {
        $this->actingAsAdmin();
        $post = BlogPost::factory()->create();

        $this->deleteJson("/api/v1/blog-posts/{$post->uuid}")->assertStatus(200);
        $this->assertSoftDeleted('blog_posts', ['uuid' => $post->uuid]);

        $this->postJson("/api/v1/blog-posts/{$post->uuid}/restore")->assertStatus(200);
        $this->assertDatabaseHas('blog_posts', ['uuid' => $post->uuid, 'deleted_at' => null]);
    }

    public function test_admin_can_reorder_posts(): void
    {
        $this->actingAsAdmin();
        $first = BlogPost::factory()->create(['display_order' => 0]);
        $second = BlogPost::factory()->create(['display_order' => 1]);

        $this->postJson('/api/v1/blog-posts/reorder', ['uuids' => [$second->uuid, $first->uuid]])
            ->assertStatus(200);

        $this->assertDatabaseHas('blog_posts', ['uuid' => $second->uuid, 'display_order' => 0]);
        $this->assertDatabaseHas('blog_posts', ['uuid' => $first->uuid, 'display_order' => 1]);
    }

    public function test_posts_can_be_searched_by_title(): void
    {
        $this->actingAsAdmin();
        BlogPost::factory()->create(['title' => 'Unique Findable Title']);
        BlogPost::factory()->create(['title' => 'Something Else']);

        $response = $this->getJson('/api/v1/blog-posts?search=Findable')->assertStatus(200);

        $this->assertSame(1, $response->json('meta.total'));
    }

    public function test_posts_can_be_filtered_by_category(): void
    {
        $this->actingAsAdmin();
        $category = BlogCategory::factory()->create();
        $otherCategory = BlogCategory::factory()->create();
        BlogPost::factory()->count(2)->create(['blog_category_id' => $category->id]);
        // Explicitly a different category — with only one category seeded,
        // the factory's "pick a random existing category" default would
        // otherwise land on the same one by definition and silently make
        // this assertion pass for the wrong reason.
        BlogPost::factory()->create(['blog_category_id' => $otherCategory->id]);

        $response = $this->getJson("/api/v1/blog-posts?filter[category]={$category->uuid}")->assertStatus(200);

        $this->assertSame(2, $response->json('meta.total'));
    }

    public function test_posts_can_be_filtered_by_status(): void
    {
        $this->actingAsAdmin();
        BlogPost::factory()->draft()->count(3)->create();
        BlogPost::factory()->count(2)->create();

        $response = $this->getJson('/api/v1/blog-posts?filter[status]=draft')->assertStatus(200);

        $this->assertSame(3, $response->json('meta.total'));
    }

    public function test_posts_are_paginated(): void
    {
        $this->actingAsAdmin();
        BlogPost::factory()->count(5)->create();

        $response = $this->getJson('/api/v1/blog-posts?per_page=2')->assertStatus(200);

        $this->assertCount(2, $response->json('data'));
        $this->assertSame(3, $response->json('meta.last_page'));
    }

    public function test_posts_sort_by_publish_date(): void
    {
        $this->actingAsAdmin();
        $older = BlogPost::factory()->create(['publish_date' => now()->subMonth()]);
        $newer = BlogPost::factory()->create(['publish_date' => now()]);

        $response = $this->getJson('/api/v1/blog-posts?sort_by=publish_date&sort_dir=desc')->assertStatus(200);

        $this->assertSame($newer->uuid, $response->json('data.0.uuid'));
        $this->assertSame($older->uuid, $response->json('data.1.uuid'));
    }
}
