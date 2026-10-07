<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\Customer;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class InvoiceTest extends TestCase
{
    use RefreshDatabase;

    private function actingAsAdmin(): User
    {
        $user = User::factory()->create();
        Sanctum::actingAs($user, ['*']);

        return $user;
    }

    public function test_guest_cannot_list_invoices(): void
    {
        $this->getJson('/api/v1/invoices')->assertStatus(401);
    }

    public function test_admin_can_create_an_invoice_and_subtotal_is_computed_from_items_not_trusted_from_request(): void
    {
        $this->actingAsAdmin();
        $customer = Customer::factory()->create();

        $response = $this->postJson('/api/v1/invoices', [
            'customer_uuid' => $customer->uuid,
            'issue_date' => now()->toDateString(),
            // Deliberately wrong — the server must ignore these and compute
            // its own subtotal/total from the items array below.
            'subtotal' => 999999,
            'total' => 999999,
            'items' => [
                ['description' => 'Haircut', 'quantity' => 1, 'unit_price' => 100],
                ['description' => 'Manicure', 'quantity' => 2, 'unit_price' => 50],
            ],
        ]);

        $response->assertStatus(201);
        // subtotal = 1*100 + 2*50 = 200, no discount/tax by default.
        $response->assertJsonPath('data.subtotal', 200);
        $response->assertJsonPath('data.total', 200);
        $response->assertJsonPath('data.payment_status', 'unpaid');
        // {branch code}-{year}-{5-digit per-branch sequence}
        $this->assertMatchesRegularExpression('/^MAIN-\d{4}-\d{5}$/', $response->json('data.invoice_number'));
    }

    public function test_discount_is_subtracted_before_tax_is_applied(): void
    {
        $this->actingAsAdmin();
        $customer = Customer::factory()->create();

        // subtotal = 200, discount = 20 -> taxable base = 180, tax @10% = 18, total = 198.
        $response = $this->postJson('/api/v1/invoices', [
            'customer_uuid' => $customer->uuid,
            'issue_date' => now()->toDateString(),
            'discount_amount' => 20,
            'tax_rate' => 10,
            'items' => [
                ['description' => 'Service', 'quantity' => 1, 'unit_price' => 200],
            ],
        ]);

        $response->assertStatus(201);
        $response->assertJsonPath('data.subtotal', 200);
        $response->assertJsonPath('data.discount_amount', 20);
        $response->assertJsonPath('data.tax_amount', 18);
        $response->assertJsonPath('data.total', 198);
    }

    public function test_discount_cannot_exceed_subtotal(): void
    {
        $this->actingAsAdmin();
        $customer = Customer::factory()->create();

        $response = $this->postJson('/api/v1/invoices', [
            'customer_uuid' => $customer->uuid,
            'issue_date' => now()->toDateString(),
            'discount_amount' => 500, // way more than the 100 subtotal
            'items' => [
                ['description' => 'Service', 'quantity' => 1, 'unit_price' => 100],
            ],
        ]);

        $response->assertStatus(201);
        // Discount is clamped to the subtotal — total can never go negative.
        $response->assertJsonPath('data.discount_amount', 100);
        $response->assertJsonPath('data.total', 0);
    }

    public function test_invoice_numbers_increment_sequentially_within_the_year(): void
    {
        $this->actingAsAdmin();
        $customer = Customer::factory()->create();
        $payload = fn () => [
            'customer_uuid' => $customer->uuid,
            'issue_date' => now()->toDateString(),
            'items' => [['description' => 'Service', 'quantity' => 1, 'unit_price' => 50]],
        ];

        $first = $this->postJson('/api/v1/invoices', $payload())->json('data.invoice_number');
        $second = $this->postJson('/api/v1/invoices', $payload())->json('data.invoice_number');

        $firstSeq = (int) substr($first, -5);
        $secondSeq = (int) substr($second, -5);
        $this->assertSame($firstSeq + 1, $secondSeq);
    }

    public function test_creating_an_invoice_requires_at_least_one_item(): void
    {
        $this->actingAsAdmin();
        $customer = Customer::factory()->create();

        $this->postJson('/api/v1/invoices', [
            'customer_uuid' => $customer->uuid,
            'issue_date' => now()->toDateString(),
            'items' => [],
        ])->assertStatus(422)->assertJsonValidationErrors(['items']);
    }

    public function test_admin_can_update_an_invoice_and_totals_are_recomputed(): void
    {
        $this->actingAsAdmin();
        $customer = Customer::factory()->create();

        $created = $this->postJson('/api/v1/invoices', [
            'customer_uuid' => $customer->uuid,
            'issue_date' => now()->toDateString(),
            'items' => [['description' => 'Service', 'quantity' => 1, 'unit_price' => 100]],
        ]);
        $uuid = $created->json('data.uuid');

        $updated = $this->putJson("/api/v1/invoices/{$uuid}", [
            'issue_date' => now()->toDateString(),
            'items' => [['description' => 'Service', 'quantity' => 2, 'unit_price' => 100]],
        ]);

        $updated->assertStatus(200);
        $updated->assertJsonPath('data.subtotal', 200);
        $updated->assertJsonPath('data.total', 200);
        $this->assertDatabaseCount('invoice_items', 1); // old item replaced, not appended
    }

    public function test_admin_can_soft_delete_and_restore_an_invoice(): void
    {
        $this->actingAsAdmin();
        $customer = Customer::factory()->create();

        $created = $this->postJson('/api/v1/invoices', [
            'customer_uuid' => $customer->uuid,
            'issue_date' => now()->toDateString(),
            'items' => [['description' => 'Service', 'quantity' => 1, 'unit_price' => 100]],
        ]);
        $uuid = $created->json('data.uuid');

        $this->deleteJson("/api/v1/invoices/{$uuid}")->assertStatus(200);
        $this->assertSoftDeleted('invoices', ['uuid' => $uuid]);

        $this->postJson("/api/v1/invoices/{$uuid}/restore")->assertStatus(200);
        $this->assertDatabaseHas('invoices', ['uuid' => $uuid, 'deleted_at' => null]);
    }

    public function test_admin_can_download_invoice_pdf(): void
    {
        $this->actingAsAdmin();
        $customer = Customer::factory()->create();

        $created = $this->postJson('/api/v1/invoices', [
            'customer_uuid' => $customer->uuid,
            'issue_date' => now()->toDateString(),
            'items' => [['description' => 'Service', 'quantity' => 1, 'unit_price' => 100]],
        ]);

        $response = $this->get("/api/v1/invoices/{$created->json('data.uuid')}/pdf");

        $response->assertStatus(200);
        $response->assertHeader('Content-Type', 'application/pdf');
    }

    public function test_sending_an_invoice_sets_sent_at(): void
    {
        $this->actingAsAdmin();
        $customer = Customer::factory()->create(['email' => 'customer@example.com']);

        $created = $this->postJson('/api/v1/invoices', [
            'customer_uuid' => $customer->uuid,
            'issue_date' => now()->toDateString(),
            'items' => [['description' => 'Service', 'quantity' => 1, 'unit_price' => 100]],
        ]);

        $response = $this->postJson("/api/v1/invoices/{$created->json('data.uuid')}/send");

        $response->assertStatus(200);
        $this->assertNotNull($response->json('data.sent_at'));
    }
}
