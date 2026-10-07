<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\Faq;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class FaqTest extends TestCase
{
    use RefreshDatabase;

    private function actingAsAdmin(): User
    {
        $user = User::factory()->create();
        Sanctum::actingAs($user, ['*']);

        return $user;
    }

    public function test_guest_cannot_list_faqs(): void
    {
        $this->getJson('/api/v1/faqs')->assertStatus(401);
    }

    public function test_admin_can_create_a_faq(): void
    {
        $this->actingAsAdmin();

        $this->postJson('/api/v1/faqs', [
            'question' => 'Do you accept walk-ins?',
            'answer' => 'Yes, subject to availability.',
            'category' => 'Booking',
            'status' => 'published',
        ])->assertStatus(201)->assertJsonPath('data.question', 'Do you accept walk-ins?');
    }

    public function test_creating_a_faq_requires_a_question_and_answer(): void
    {
        $this->actingAsAdmin();

        $this->postJson('/api/v1/faqs', ['status' => 'published'])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['question', 'answer']);
    }

    public function test_admin_can_update_a_faq(): void
    {
        $this->actingAsAdmin();
        $faq = Faq::factory()->create(['question' => 'Old question?']);

        $this->putJson("/api/v1/faqs/{$faq->uuid}", [
            'question' => 'New question?',
            'answer' => $faq->answer,
            'status' => $faq->status->value,
        ])->assertStatus(200)->assertJsonPath('data.question', 'New question?');
    }

    public function test_admin_can_soft_delete_and_restore_a_faq(): void
    {
        $this->actingAsAdmin();
        $faq = Faq::factory()->create();

        $this->deleteJson("/api/v1/faqs/{$faq->uuid}")->assertStatus(200);
        $this->assertSoftDeleted('faqs', ['uuid' => $faq->uuid]);

        $this->postJson("/api/v1/faqs/{$faq->uuid}/restore")->assertStatus(200);
        $this->assertDatabaseHas('faqs', ['uuid' => $faq->uuid, 'deleted_at' => null]);
    }

    public function test_admin_can_reorder_faqs(): void
    {
        $this->actingAsAdmin();
        $first = Faq::factory()->create(['display_order' => 0]);
        $second = Faq::factory()->create(['display_order' => 1]);

        $this->postJson('/api/v1/faqs/reorder', ['uuids' => [$second->uuid, $first->uuid]])
            ->assertStatus(200);

        $this->assertDatabaseHas('faqs', ['uuid' => $second->uuid, 'display_order' => 0]);
        $this->assertDatabaseHas('faqs', ['uuid' => $first->uuid, 'display_order' => 1]);
    }

    public function test_faqs_can_be_filtered_by_category(): void
    {
        $this->actingAsAdmin();
        Faq::factory()->count(2)->create(['category' => 'Pricing']);
        Faq::factory()->create(['category' => 'General']);

        $response = $this->getJson('/api/v1/faqs?filter[category]=Pricing')->assertStatus(200);

        $this->assertSame(2, $response->json('meta.total'));
    }

    public function test_faqs_are_paginated_and_default_sorted_by_display_order(): void
    {
        $this->actingAsAdmin();
        Faq::factory()->create(['display_order' => 2, 'question' => 'Third?']);
        Faq::factory()->create(['display_order' => 0, 'question' => 'First?']);
        Faq::factory()->create(['display_order' => 1, 'question' => 'Second?']);

        $response = $this->getJson('/api/v1/faqs?per_page=10')->assertStatus(200);

        $this->assertSame('First?', $response->json('data.0.question'));
        $this->assertSame('Second?', $response->json('data.1.question'));
        $this->assertSame('Third?', $response->json('data.2.question'));
    }
}
