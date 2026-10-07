<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\Expense;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class ExpenseTest extends TestCase
{
    use RefreshDatabase;

    private function actingAsAdmin(): User
    {
        $user = User::factory()->create();
        Sanctum::actingAs($user, ['*']);

        return $user;
    }

    public function test_guest_cannot_list_expenses(): void
    {
        $this->getJson('/api/v1/expenses')->assertStatus(401);
    }

    public function test_admin_can_create_an_expense(): void
    {
        $this->actingAsAdmin();

        $response = $this->postJson('/api/v1/expenses', [
            'title' => 'Monthly rent',
            'category' => 'rent',
            'amount' => 5000,
            'date' => now()->toDateString(),
            'payment_method' => 'bank_transfer',
        ]);

        $response->assertStatus(201)->assertJsonPath('data.title', 'Monthly rent');
        $this->assertDatabaseHas('expenses', ['title' => 'Monthly rent', 'category' => 'rent']);
    }

    public function test_creating_an_expense_requires_a_positive_amount(): void
    {
        $this->actingAsAdmin();

        $this->postJson('/api/v1/expenses', [
            'title' => 'Bad expense', 'category' => 'other', 'amount' => 0, 'date' => now()->toDateString(),
        ])->assertStatus(422)->assertJsonValidationErrors(['amount']);
    }

    public function test_admin_can_upload_a_receipt_with_an_expense(): void
    {
        Storage::fake('public');
        $this->actingAsAdmin();

        $response = $this->postJson('/api/v1/expenses', [
            'title' => 'Product restock',
            'category' => 'products',
            'amount' => 300,
            'date' => now()->toDateString(),
            'receipt' => UploadedFile::fake()->image('receipt.jpg'),
        ]);

        $response->assertStatus(201);
        $this->assertNotNull($response->json('data.receipt_url'));
    }

    public function test_expenses_can_be_filtered_by_category(): void
    {
        $this->actingAsAdmin();
        Expense::factory()->create(['category' => 'rent']);
        Expense::factory()->create(['category' => 'marketing']);
        Expense::factory()->create(['category' => 'marketing']);

        $response = $this->getJson('/api/v1/expenses?filter[category]=marketing');

        $response->assertStatus(200);
        $this->assertCount(2, $response->json('data'));
    }

    public function test_expenses_can_be_filtered_by_date_range(): void
    {
        $this->actingAsAdmin();
        Expense::factory()->create(['date' => now()->subDays(40)]);
        Expense::factory()->create(['date' => now()->subDays(5)]);

        $response = $this->getJson('/api/v1/expenses?date_from='.now()->subDays(10)->toDateString().'&date_to='.now()->toDateString());

        $response->assertStatus(200);
        $this->assertCount(1, $response->json('data'));
    }

    public function test_expenses_can_be_searched_by_title(): void
    {
        $this->actingAsAdmin();
        Expense::factory()->create(['title' => 'Electricity bill']);
        Expense::factory()->create(['title' => 'Nail supplies']);

        $response = $this->getJson('/api/v1/expenses?search=Electricity');

        $response->assertStatus(200);
        $this->assertCount(1, $response->json('data'));
    }

    public function test_admin_can_update_and_soft_delete_and_restore_an_expense(): void
    {
        $this->actingAsAdmin();
        $expense = Expense::factory()->create(['title' => 'Old title']);

        $this->putJson("/api/v1/expenses/{$expense->uuid}", [
            'title' => 'New title', 'category' => $expense->category->value, 'amount' => 100, 'date' => now()->toDateString(),
        ])->assertStatus(200)->assertJsonPath('data.title', 'New title');

        $this->deleteJson("/api/v1/expenses/{$expense->uuid}")->assertStatus(200);
        $this->assertSoftDeleted('expenses', ['uuid' => $expense->uuid]);

        $this->postJson("/api/v1/expenses/{$expense->uuid}/restore")->assertStatus(200);
        $this->assertDatabaseHas('expenses', ['uuid' => $expense->uuid, 'deleted_at' => null]);
    }

    public function test_admin_can_export_expenses_as_csv(): void
    {
        $this->actingAsAdmin();
        Expense::factory()->count(3)->create();

        $response = $this->get('/api/v1/expenses/export');

        $response->assertStatus(200);
        $response->assertHeader('Content-Type', 'text/csv; charset=UTF-8');
    }
}
