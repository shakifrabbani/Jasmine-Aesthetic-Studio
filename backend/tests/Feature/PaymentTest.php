<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\Customer;
use App\Models\Invoice;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class PaymentTest extends TestCase
{
    use RefreshDatabase;

    private function actingAsAdmin(): User
    {
        $user = User::factory()->create();
        Sanctum::actingAs($user, ['*']);

        return $user;
    }

    private function createInvoice(Customer $customer, float $total): Invoice
    {
        $response = $this->postJson('/api/v1/invoices', [
            'customer_uuid' => $customer->uuid,
            'issue_date' => now()->toDateString(),
            'items' => [['description' => 'Service', 'quantity' => 1, 'unit_price' => $total]],
        ]);

        return Invoice::query()->where('uuid', $response->json('data.uuid'))->firstOrFail();
    }

    public function test_guest_cannot_record_a_payment(): void
    {
        $this->postJson('/api/v1/payments', [])->assertStatus(401);
    }

    public function test_a_partial_payment_marks_the_invoice_partially_paid(): void
    {
        $this->actingAsAdmin();
        $customer = Customer::factory()->create();
        $invoice = $this->createInvoice($customer, 200);

        $response = $this->postJson('/api/v1/payments', [
            'invoice_uuid' => $invoice->uuid,
            'amount' => 80,
            'method' => 'cash',
        ]);

        $response->assertStatus(201);

        $invoice->refresh();
        $this->assertEquals(80.0, (float) $invoice->paid_amount);
        $this->assertEquals('partially_paid', $invoice->payment_status->value);
    }

    public function test_a_full_payment_marks_the_invoice_paid(): void
    {
        $this->actingAsAdmin();
        $customer = Customer::factory()->create();
        $invoice = $this->createInvoice($customer, 150);

        $this->postJson('/api/v1/payments', [
            'invoice_uuid' => $invoice->uuid,
            'amount' => 150,
            'method' => 'card',
        ])->assertStatus(201);

        $invoice->refresh();
        $this->assertEquals('paid', $invoice->payment_status->value);
        $this->assertEquals(0.0, $invoice->remainingAmount());
    }

    public function test_multiple_partial_payments_accumulate_to_paid(): void
    {
        $this->actingAsAdmin();
        $customer = Customer::factory()->create();
        $invoice = $this->createInvoice($customer, 100);

        $this->postJson('/api/v1/payments', ['invoice_uuid' => $invoice->uuid, 'amount' => 40, 'method' => 'cash'])->assertStatus(201);
        $this->postJson('/api/v1/payments', ['invoice_uuid' => $invoice->uuid, 'amount' => 60, 'method' => 'card'])->assertStatus(201);

        $invoice->refresh();
        $this->assertEquals(100.0, (float) $invoice->paid_amount);
        $this->assertEquals('paid', $invoice->payment_status->value);
    }

    public function test_a_payment_cannot_exceed_the_remaining_balance(): void
    {
        $this->actingAsAdmin();
        $customer = Customer::factory()->create();
        $invoice = $this->createInvoice($customer, 100);

        $this->postJson('/api/v1/payments', ['invoice_uuid' => $invoice->uuid, 'amount' => 70, 'method' => 'cash'])->assertStatus(201);

        // Only 30 remains — 50 must be rejected.
        $response = $this->postJson('/api/v1/payments', ['invoice_uuid' => $invoice->uuid, 'amount' => 50, 'method' => 'cash']);

        $response->assertStatus(422)->assertJsonValidationErrors(['amount']);
        $this->assertEquals(70.0, (float) $invoice->fresh()->paid_amount);
    }

    public function test_a_zero_or_negative_payment_amount_is_rejected(): void
    {
        $this->actingAsAdmin();
        $customer = Customer::factory()->create();
        $invoice = $this->createInvoice($customer, 100);

        $this->postJson('/api/v1/payments', ['invoice_uuid' => $invoice->uuid, 'amount' => 0, 'method' => 'cash'])
            ->assertStatus(422)->assertJsonValidationErrors(['amount']);

        $this->postJson('/api/v1/payments', ['invoice_uuid' => $invoice->uuid, 'amount' => -10, 'method' => 'cash'])
            ->assertStatus(422)->assertJsonValidationErrors(['amount']);
    }

    public function test_refunding_a_full_payment_reverts_the_invoice_to_refunded(): void
    {
        $this->actingAsAdmin();
        $customer = Customer::factory()->create();
        $invoice = $this->createInvoice($customer, 100);

        $payment = $this->postJson('/api/v1/payments', ['invoice_uuid' => $invoice->uuid, 'amount' => 100, 'method' => 'cash'])
            ->assertStatus(201);

        $this->postJson("/api/v1/payments/{$payment->json('data.uuid')}/refund")
            ->assertStatus(200)
            ->assertJsonPath('data.status', 'refunded');

        $invoice->refresh();
        $this->assertEquals(0.0, (float) $invoice->paid_amount);
        $this->assertEquals('refunded', $invoice->payment_status->value);
    }

    public function test_refunding_one_of_two_partial_payments_leaves_the_invoice_partially_paid(): void
    {
        $this->actingAsAdmin();
        $customer = Customer::factory()->create();
        $invoice = $this->createInvoice($customer, 100);

        $first = $this->postJson('/api/v1/payments', ['invoice_uuid' => $invoice->uuid, 'amount' => 40, 'method' => 'cash'])->json('data.uuid');
        $this->postJson('/api/v1/payments', ['invoice_uuid' => $invoice->uuid, 'amount' => 30, 'method' => 'card'])->assertStatus(201);

        $this->postJson("/api/v1/payments/{$first}/refund")->assertStatus(200);

        $invoice->refresh();
        $this->assertEquals(30.0, (float) $invoice->paid_amount);
        $this->assertEquals('partially_paid', $invoice->payment_status->value);
    }

    public function test_a_payment_cannot_be_refunded_twice(): void
    {
        $this->actingAsAdmin();
        $customer = Customer::factory()->create();
        $invoice = $this->createInvoice($customer, 100);

        $payment = $this->postJson('/api/v1/payments', ['invoice_uuid' => $invoice->uuid, 'amount' => 100, 'method' => 'cash'])
            ->json('data.uuid');

        $this->postJson("/api/v1/payments/{$payment}/refund")->assertStatus(200);
        $this->postJson("/api/v1/payments/{$payment}/refund")->assertStatus(422);
    }

    public function test_invoice_payments_endpoint_lists_only_that_invoices_payments(): void
    {
        $this->actingAsAdmin();
        $customer = Customer::factory()->create();
        $invoiceA = $this->createInvoice($customer, 100);
        $invoiceB = $this->createInvoice($customer, 100);

        $this->postJson('/api/v1/payments', ['invoice_uuid' => $invoiceA->uuid, 'amount' => 50, 'method' => 'cash'])->assertStatus(201);
        $this->postJson('/api/v1/payments', ['invoice_uuid' => $invoiceB->uuid, 'amount' => 20, 'method' => 'cash'])->assertStatus(201);

        $response = $this->getJson("/api/v1/invoices/{$invoiceA->uuid}/payments");

        $response->assertStatus(200);
        $this->assertCount(1, $response->json('data'));
        $this->assertEquals(50.0, $response->json('data.0.amount'));
    }
}
