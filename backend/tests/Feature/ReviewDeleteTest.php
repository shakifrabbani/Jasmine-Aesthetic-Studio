<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\Review;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/** QA 2026-12-02 (found by the API route sweep): deleting a review that does not exist answered "deleted". */
class ReviewDeleteTest extends TestCase
{
    use RefreshDatabase;

    public function test_deleting_an_unknown_review_answers_404_and_a_real_one_is_deleted(): void
    {
        Sanctum::actingAs(User::factory()->create(), ['*']);

        $this->deleteJson('/api/v1/reviews/00000000-0000-4000-8000-000000000000')->assertNotFound();

        $review = Review::factory()->create();
        $this->deleteJson("/api/v1/reviews/{$review->uuid}")->assertOk();
        $this->assertSoftDeleted($review);
        // Already gone: a second delete is not a success either.
        $this->deleteJson("/api/v1/reviews/{$review->uuid}")->assertNotFound();
    }
}
