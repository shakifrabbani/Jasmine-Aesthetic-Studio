<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Enums\UserRole;
use App\Models\Clinic\Appointment;
use App\Models\Clinic\Patient;
use App\Models\Clinic\Staff as ClinicStaff;
use App\Models\Clinic\Treatment;
use App\Models\Customer;
use App\Models\Expense;
use App\Models\Service;
use App\Models\Staff;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Laravel\Sanctum\Sanctum;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

/**
 * The lists the panel and the till open most often cost the same number of
 * queries for 3 rows as for 30: none of them asks the database once per row.
 */
class QueryBudgetTest extends TestCase
{
    use RefreshDatabase;

    private function queries(string $url): int
    {
        $count = 0;
        DB::listen(function () use (&$count): void {
            $count++;
        });
        $this->getJson($url)->assertOk();
        DB::getEventDispatcher()->forget(\Illuminate\Database\Events\QueryExecuted::class);

        return $count;
    }

    private function studio(int $rows): void
    {
        static $offset = 0;
        $this->actingAsBranchAdmin();
        $services = Service::factory()->count(2)->create(['price' => 1000, 'discount_price' => null]);
        Customer::factory()->count($rows)->create();
        Staff::factory()->count($rows)->create(['branch_id' => $this->defaultBranch->id]);
        Expense::factory()->count($rows)->create(['branch_id' => $this->defaultBranch->id]);
        for ($i = $offset; $i < $offset + $rows; $i++) {
            $this->postJson('/api/v1/pos/checkout', $this->posSale(['name' => "Client {$i}", 'phone' => '0300'.str_pad((string) $i, 7, '0', STR_PAD_LEFT), 'service_uuids' => $services->pluck('uuid')->all(), 'payment_method' => 'cash']))->assertCreated();
        }
        $offset += $rows;
    }

    private function clinic(int $rows): void
    {
        static $offset = 0;
        $user = User::factory()->create(['role' => UserRole::ClinicStaff->value, 'clinic_role' => 'admin', 'branch_id' => null]);
        Sanctum::actingAs($user, ['*']);
        $doctor = ClinicStaff::query()->create(['name' => 'Dr A', 'kind' => 'doctor', 'status' => 'active']);
        $treatment = Treatment::query()->create(['name' => 'Peel', 'price' => 3000, 'duration_minutes' => 30, 'status' => 'active', 'show_on_website' => true]);
        for ($i = $offset; $i < $offset + $rows; $i++) {
            $patient = Patient::query()->create(['name' => "Patient {$i}", 'phone' => '0301'.str_pad((string) $i, 7, '0', STR_PAD_LEFT), 'phone_key' => '0301'.str_pad((string) $i, 7, '0', STR_PAD_LEFT), 'status' => 'active']);
            Appointment::query()->create(['patient_id' => $patient->id, 'staff_id' => $doctor->id, 'treatment_id' => $treatment->id, 'type' => 'treatment', 'scheduled_at' => today()->setTime(9, 0)->addMinutes(30 * $i), 'duration_minutes' => 30, 'status' => 'confirmed']);
            $this->postJson('/api/v1/clinic/invoices', ['idempotency_key' => "budget-{$i}-".uniqid(), 'patient_uuid' => $patient->uuid, 'items' => [['kind' => 'treatment', 'uuid' => $treatment->uuid, 'quantity' => 1]], 'paid_amount' => 1000, 'method' => 'cash'])->assertCreated();
        }
        $offset += $rows;
    }

    public static function studioLists(): array
    {
        return [['/api/v1/invoices?per_page=50'], ['/api/v1/customers?per_page=50'], ['/api/v1/staff?per_page=50'], ['/api/v1/expenses?per_page=50'],
            ['/api/v1/appointments?per_page=50'], ['/api/v1/payments?per_page=50'], ['/api/v1/kiosk/dashboard'], ['/api/v1/pos/invoices/outstanding'], ['/api/v1/public/services']];
    }

    #[DataProvider('studioLists')]
    public function test_a_studio_list_does_not_query_per_row(string $url): void
    {
        $this->studio(3);
        $few = $this->queries($url);
        $this->studio(22);
        $many = $this->queries($url);

        $this->assertGreaterThan(0, $few);
        fwrite(STDERR, sprintf("%-45s %3d queries / 3 rows  %3d / 25 rows
", $url, $few, $many));
        $this->assertLessThanOrEqual($few + 2, $many, "{$url}: {$few} queries for 3 rows, {$many} for 25");
    }

    public static function clinicLists(): array
    {
        return [['/api/v1/clinic/invoices?per_page=50'], ['/api/v1/clinic/patients?per_page=50'], ['/api/v1/clinic/appointments?per_page=50'],
            ['/api/v1/clinic/payments?per_page=50'], ['/api/v1/clinic/dashboard'], ['/api/v1/clinic/lookup/patients'], ['/api/v1/public/clinic']];
    }

    #[DataProvider('clinicLists')]
    public function test_a_clinic_list_does_not_query_per_row(string $url): void
    {
        $this->clinic(3);
        $few = $this->queries($url);
        $this->clinic(22);
        $many = $this->queries($url);

        $this->assertGreaterThan(0, $few);
        fwrite(STDERR, sprintf("%-45s %3d queries / 3 rows  %3d / 25 rows
", $url, $few, $many));
        $this->assertLessThanOrEqual($few + 2, $many, "{$url}: {$few} queries for 3 rows, {$many} for 25");
    }
}
