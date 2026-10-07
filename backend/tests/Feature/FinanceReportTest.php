<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\Booking;
use App\Models\Customer;
use App\Models\Expense;
use App\Models\Service;
use App\Models\Staff;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class FinanceReportTest extends TestCase
{
    use RefreshDatabase;

    private function actingAsAdmin(): User
    {
        $user = User::factory()->create();
        Sanctum::actingAs($user, ['*']);

        return $user;
    }

    private function completedBooking(float $price, ?Carbon $when = null): Booking
    {
        return Booking::factory()->create([
            'status' => 'completed',
            'price' => $price,
            'scheduled_at' => $when ?? Carbon::today()->setTime(10, 0),
        ]);
    }

    public function test_guest_cannot_view_finance_stats(): void
    {
        $this->getJson('/api/v1/finance/stats')->assertStatus(401);
    }

    public function test_finance_stats_revenue_matches_completed_booking_prices_only(): void
    {
        $this->actingAsAdmin();
        $this->completedBooking(100);
        $this->completedBooking(50);
        // Pending bookings must not count as revenue.
        Booking::factory()->create(['status' => 'pending', 'price' => 999]);

        $response = $this->getJson('/api/v1/finance/stats');

        $response->assertStatus(200);
        $this->assertEquals(150.0, $response->json('data.total_revenue'));
    }

    public function test_profit_equals_revenue_minus_expenses(): void
    {
        $this->actingAsAdmin();
        $this->completedBooking(500);
        Expense::factory()->create(['amount' => 150]);
        Expense::factory()->create(['amount' => 50]);

        $response = $this->getJson('/api/v1/finance/stats');

        $response->assertStatus(200);
        $this->assertEquals(500.0, $response->json('data.total_revenue'));
        $this->assertEquals(200.0, $response->json('data.total_expenses'));
        $this->assertEquals(300.0, $response->json('data.profit'));
    }

    public function test_outstanding_payments_sums_remaining_balance_of_unpaid_and_partial_invoices(): void
    {
        $this->actingAsAdmin();
        $customer = Customer::factory()->create();

        $unpaid = $this->postJson('/api/v1/invoices', [
            'customer_uuid' => $customer->uuid, 'issue_date' => now()->toDateString(),
            'items' => [['description' => 'A', 'quantity' => 1, 'unit_price' => 100]],
        ])->json('data.uuid');

        $partial = $this->postJson('/api/v1/invoices', [
            'customer_uuid' => $customer->uuid, 'issue_date' => now()->toDateString(),
            'items' => [['description' => 'B', 'quantity' => 1, 'unit_price' => 100]],
        ])->json('data.uuid');
        $this->postJson('/api/v1/payments', ['invoice_uuid' => $partial, 'amount' => 40, 'method' => 'cash']);

        $paid = $this->postJson('/api/v1/invoices', [
            'customer_uuid' => $customer->uuid, 'issue_date' => now()->toDateString(),
            'items' => [['description' => 'C', 'quantity' => 1, 'unit_price' => 100]],
        ])->json('data.uuid');
        $this->postJson('/api/v1/payments', ['invoice_uuid' => $paid, 'amount' => 100, 'method' => 'cash']);

        $response = $this->getJson('/api/v1/finance/stats');

        // unpaid: 100 remaining, partial: 60 remaining, paid: 0 remaining -> 160.
        $this->assertEquals(160.0, $response->json('data.outstanding_payments'));
    }

    public function test_revenue_report_returns_daily_breakdown_within_date_range(): void
    {
        $this->actingAsAdmin();
        $this->completedBooking(100, Carbon::today());
        $this->completedBooking(200, Carbon::today()->subDays(10)); // outside range

        $response = $this->getJson('/api/v1/reports/revenue?date_from='.Carbon::today()->toDateString().'&date_to='.Carbon::today()->toDateString());

        $response->assertStatus(200);
        $this->assertEquals(100.0, $response->json('data.total_revenue'));
    }

    public function test_expense_report_groups_by_category(): void
    {
        $this->actingAsAdmin();
        Expense::factory()->create(['category' => 'rent', 'amount' => 1000]);
        Expense::factory()->create(['category' => 'rent', 'amount' => 500]);
        Expense::factory()->create(['category' => 'marketing', 'amount' => 200]);

        $response = $this->getJson('/api/v1/reports/expenses');

        $response->assertStatus(200);
        $this->assertEquals(1700.0, $response->json('data.total'));
        $byCategory = collect($response->json('data.by_category'))->keyBy('category');
        $this->assertEquals(1500.0, $byCategory['rent']['total']);
        $this->assertEquals(200.0, $byCategory['marketing']['total']);
    }

    public function test_profit_loss_report_matches_revenue_minus_expenses(): void
    {
        $this->actingAsAdmin();
        $this->completedBooking(1000);
        Expense::factory()->create(['amount' => 300]);

        $response = $this->getJson('/api/v1/reports/profit-loss');

        $response->assertStatus(200);
        $response->assertJsonPath('data.revenue', 1000);
        $response->assertJsonPath('data.expenses', 300);
        $response->assertJsonPath('data.profit', 700);
    }

    public function test_staff_performance_report_sums_revenue_per_staff_member(): void
    {
        $this->actingAsAdmin();
        $staff = Staff::factory()->create();
        Booking::factory()->create(['staff_id' => $staff->id, 'status' => 'completed', 'price' => 100]);
        Booking::factory()->create(['staff_id' => $staff->id, 'status' => 'completed', 'price' => 150]);

        $response = $this->getJson('/api/v1/reports/staff-performance');

        $response->assertStatus(200);
        $row = collect($response->json('data.staff'))->firstWhere('uuid', $staff->uuid);
        $this->assertEquals(250.0, $row['revenue']);
        $this->assertEquals(2, $row['bookings']);
    }

    public function test_service_performance_report_sums_revenue_per_service(): void
    {
        $this->actingAsAdmin();
        $service = Service::factory()->create();
        Booking::factory()->create(['service_id' => $service->id, 'status' => 'completed', 'price' => 80]);

        $response = $this->getJson('/api/v1/reports/service-performance');

        $response->assertStatus(200);
        $row = collect($response->json('data.services'))->firstWhere('uuid', $service->uuid);
        $this->assertEquals(80.0, $row['revenue']);
    }

    public function test_customer_report_ranks_by_total_spend(): void
    {
        $this->actingAsAdmin();
        $bigSpender = Customer::factory()->create();
        Booking::factory()->create(['customer_id' => $bigSpender->id, 'status' => 'completed', 'price' => 500]);

        $response = $this->getJson('/api/v1/reports/customers');

        $response->assertStatus(200);
        $this->assertEquals($bigSpender->uuid, $response->json('data.customers.0.uuid'));
    }

    public function test_payment_report_separates_collected_from_refunded(): void
    {
        $this->actingAsAdmin();
        $customer = Customer::factory()->create();
        $invoice = $this->postJson('/api/v1/invoices', [
            'customer_uuid' => $customer->uuid, 'issue_date' => now()->toDateString(),
            'items' => [['description' => 'A', 'quantity' => 1, 'unit_price' => 100]],
        ])->json('data.uuid');
        $payment = $this->postJson('/api/v1/payments', ['invoice_uuid' => $invoice, 'amount' => 100, 'method' => 'cash'])->json('data.uuid');
        $this->postJson("/api/v1/payments/{$payment}/refund");

        $response = $this->getJson('/api/v1/reports/payments');

        $response->assertStatus(200);
        $this->assertEquals(0.0, $response->json('data.total_collected'));
        $this->assertEquals(100.0, $response->json('data.total_refunded'));
    }

    public function test_appointment_report_breaks_down_by_status(): void
    {
        $this->actingAsAdmin();
        Booking::factory()->create(['status' => 'completed']);
        Booking::factory()->create(['status' => 'completed']);
        Booking::factory()->create(['status' => 'cancelled']);

        $response = $this->getJson('/api/v1/reports/appointments');

        $response->assertStatus(200);
        $this->assertEquals(2, $response->json('data.by_status.completed'));
        $this->assertEquals(1, $response->json('data.by_status.cancelled'));
    }

    public function test_unknown_report_type_returns_404(): void
    {
        $this->actingAsAdmin();

        $this->getJson('/api/v1/reports/not-a-real-report')->assertStatus(404);
    }

    public function test_report_can_be_exported_as_csv(): void
    {
        $this->actingAsAdmin();
        Expense::factory()->create(['category' => 'rent', 'amount' => 100]);

        $response = $this->get('/api/v1/reports/expenses/export?format=csv');

        $response->assertStatus(200);
        $response->assertHeader('Content-Type', 'text/csv; charset=UTF-8');
    }

    public function test_report_can_be_exported_as_excel(): void
    {
        $this->actingAsAdmin();
        Expense::factory()->create(['category' => 'rent', 'amount' => 100]);

        $response = $this->get('/api/v1/reports/expenses/export?format=xlsx');

        $response->assertStatus(200);
        $this->assertStringContainsString('spreadsheetml', $response->headers->get('Content-Type'));
    }

    public function test_report_can_be_exported_as_pdf(): void
    {
        $this->actingAsAdmin();
        Expense::factory()->create(['category' => 'rent', 'amount' => 100]);

        $response = $this->get('/api/v1/reports/expenses/export?format=pdf');

        $response->assertStatus(200);
        $response->assertHeader('Content-Type', 'application/pdf');
    }
}
