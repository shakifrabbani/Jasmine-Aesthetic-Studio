<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\Coupon;
use App\Models\Customer;
use App\Models\Invoice;
use App\Models\Service;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/** Every printed or downloaded bill ends with the software credit, after all its figures. */
class InvoicePdfBrandingTest extends TestCase
{
    use RefreshDatabase;

    private function assertEndsWithCredit(string $html): void
    {
        $credit = strpos($html, 'Powered by <strong>ROBONEX</strong>');
        $this->assertNotFalse($credit, 'the credit is printed');
        $this->assertStringContainsString('Phone: 03014965717', $html);
        // After the totals and everything else on the bill.
        $this->assertGreaterThan(strpos($html, 'Remaining'), $credit);
        $this->assertGreaterThan(strpos($html, 'Notes:'), $credit);
        $this->assertSame(1, substr_count($html, 'ROBONEX'));
    }

    public function test_a_till_bill_and_an_admin_bill_both_end_with_the_credit_and_their_figures_are_unchanged(): void
    {
        $service = Service::factory()->create(['price' => 2500, 'discount_price' => null]);
        Coupon::factory()->create(['code' => 'TEN', 'discount_type' => 'percentage', 'discount_value' => 10, 'min_amount' => null, 'max_discount' => null]);
        $this->actingAsPosUser();
        $till = $this->postJson('/api/v1/pos/checkout', $this->posSale([
            'service_uuids' => [$service->uuid], 'coupon_code' => 'TEN', 'notes' => 'Prefers a short nail',
        ]))->assertCreated()->json('data.invoice');

        $this->actingAsBranchAdmin();
        $admin = $this->postJson('/api/v1/invoices', [
            'customer_uuid' => Customer::factory()->create()->uuid, 'issue_date' => now()->toDateString(), 'notes' => 'Raised by hand',
            'items' => [['description' => 'Gift voucher', 'quantity' => 1, 'unit_price' => 3000]],
        ])->assertCreated()->json('data');

        foreach ([$till, $admin] as $bill) {
            $invoice = Invoice::query()->where('uuid', $bill['uuid'])->sole();
            $this->assertEndsWithCredit(view('pdf.invoice', ['invoice' => $invoice])->render());
            $this->get("/api/v1/invoices/{$bill['uuid']}/pdf")->assertOk()->assertHeader('Content-Type', 'application/pdf');
        }

        // The credit is print-only: the bills' figures are what they were.
        $this->assertSame([2500.0, 250.0, 2250.0], [(float) $till['subtotal'], (float) $till['discount_amount'], (float) $till['total']]);
        $this->assertSame(3000.0, (float) $admin['total']);
    }
}
