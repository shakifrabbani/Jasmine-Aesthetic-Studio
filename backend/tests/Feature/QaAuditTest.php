<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Enums\UserRole;
use App\Models\Clinic\Expense as ClinicExpense;
use App\Models\Clinic\Invoice as ClinicInvoice;
use App\Models\Clinic\Patient;
use App\Models\Clinic\Product as ClinicProduct;
use App\Models\Clinic\Treatment;
use App\Models\Customer;
use App\Models\Expense;
use App\Models\Invoice;
use App\Models\Service;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/**
 * The pre-launch QA audit (30 Nov 2026): what the rest of the suite does not
 * already prove — the two businesses kept apart, the clinic's money end to
 * end, day boundaries in Pakistan time, tampered requests and uploads.
 */
class QaAuditTest extends TestCase
{
    use RefreshDatabase;

    private const string CLINIC = '/api/v1/clinic';

    private function clinicAccount(string $role = 'admin'): User
    {
        $user = User::factory()->create(['role' => UserRole::ClinicStaff->value, 'clinic_role' => $role, 'branch_id' => null]);
        Sanctum::actingAs($user, ['*']);

        return $user;
    }

    private function treatment(array $over = []): Treatment
    {
        return Treatment::query()->create(['name' => 'HydraFacial', 'price' => 6000, 'duration_minutes' => 45, 'status' => 'active', 'show_on_website' => true, ...$over]);
    }

    private function patient(string $name = 'Ayesha'): Patient
    {
        return Patient::query()->create(['name' => $name, 'phone' => '0300 1234567', 'phone_key' => '03001234567', 'status' => 'active']);
    }

    private function clinicBill(array $items, array $over = []): \Illuminate\Testing\TestResponse
    {
        return $this->postJson(self::CLINIC.'/invoices', ['idempotency_key' => 'qa-'.uniqid(), 'items' => $items, ...$over]);
    }

    // ---- The two businesses stay apart -----------------------------------

    public function test_a_clinic_sale_and_expense_never_reach_the_studios_figures(): void
    {
        $this->actingAsSuperAdmin();
        $before = [
            $this->getJson('/api/v1/finance/stats')->assertOk()->json('data'),
            $this->getJson('/api/v1/reports/revenue?date_from='.today()->toDateString().'&date_to='.today()->toDateString())->assertOk()->json('data'),
            $this->getJson('/api/v1/expenses')->assertOk()->json('meta.total'),
            $this->getJson('/api/v1/customers')->assertOk()->json('meta.total'),
        ];

        $this->clinicAccount();
        $patient = $this->postJson(self::CLINIC.'/patients', ['name' => 'Clinic Only', 'phone' => '0300 7654321'])->assertCreated()->json('data.uuid');
        $this->clinicBill([['kind' => 'treatment', 'uuid' => $this->treatment()->uuid, 'quantity' => 1]], ['patient_uuid' => $patient, 'paid_amount' => 6000, 'method' => 'cash'])->assertCreated();
        $this->postJson(self::CLINIC.'/expenses', ['title' => 'Laser gel', 'amount' => 2500, 'spent_on' => today()->toDateString(), 'method' => 'cash'])->assertCreated();

        $this->actingAsSuperAdmin();
        $this->assertEquals($before, [
            $this->getJson('/api/v1/finance/stats')->json('data'),
            $this->getJson('/api/v1/reports/revenue?date_from='.today()->toDateString().'&date_to='.today()->toDateString())->json('data'),
            $this->getJson('/api/v1/expenses')->json('meta.total'),
            $this->getJson('/api/v1/customers')->json('meta.total'),
        ]);
        $this->assertSame(0, $this->getJson('/api/v1/customers?search=Clinic%20Only')->json('meta.total'));
    }

    public function test_a_studio_sale_and_expense_never_reach_the_clinics_figures(): void
    {
        $this->clinicAccount();
        $range = '?from='.today()->toDateString().'&to='.today()->toDateString();
        $before = [$this->getJson(self::CLINIC.'/reports'.$range)->assertOk()->json('data'), $this->getJson(self::CLINIC.'/dashboard')->assertOk()->json('data')];

        $this->actingAsBranchAdmin();
        $service = Service::factory()->create(['name' => 'Studio Gel Manicure', 'price' => 2500, 'discount_price' => null]);
        $this->postJson('/api/v1/pos/checkout', $this->posSale(['name' => 'Studio Client', 'service_uuids' => [$service->uuid], 'payment_method' => 'cash']))->assertCreated();
        $this->postJson('/api/v1/expenses', ['title' => 'Nail polish', 'category' => 'products', 'amount' => 900, 'date' => today()->toDateString(), 'payment_method' => 'cash'])->assertCreated();

        $this->clinicAccount();
        $this->assertEquals($before, [$this->getJson(self::CLINIC.'/reports'.$range)->json('data'), $this->getJson(self::CLINIC.'/dashboard')->json('data')]);
        $this->assertSame([], $this->getJson(self::CLINIC.'/lookup/patients?search=Studio')->json('data'));
        $this->assertNotContains('Studio Gel Manicure', array_column($this->getJson(self::CLINIC.'/lookup/treatments')->json('data'), 'name'));
    }

    public function test_each_price_list_shows_only_its_own_business(): void
    {
        Service::factory()->create(['name' => 'Studio Only Service']);
        $this->treatment(['name' => 'Clinic Only Treatment']);

        $studio = array_column($this->getJson('/api/v1/public/services')->assertOk()->json('data'), 'name');
        $clinic = array_column($this->getJson('/api/v1/public/clinic')->assertOk()->json('data.treatments'), 'name');

        $this->assertContains('Studio Only Service', $studio);
        $this->assertNotContains('Clinic Only Treatment', $studio);
        $this->assertContains('Clinic Only Treatment', $clinic);
        $this->assertNotContains('Studio Only Service', $clinic);
    }

    public function test_clinic_accounts_and_tills_are_refused_by_the_api_not_only_the_screens(): void
    {
        $this->clinicAccount('receptionist');
        foreach (['/api/v1/customers', '/api/v1/invoices', '/api/v1/expenses', '/api/v1/finance/stats', '/api/v1/staff', '/api/v1/pos/session', '/api/v1/users'] as $url) {
            $this->assertContains($this->getJson($url)->status(), [403], $url);
        }

        // A till that may bill the clinic still sees none of the studio's back office.
        Sanctum::actingAs(User::factory()->posUser($this->defaultBranch)->create(['pos_clinic' => true]), ['*']);
        foreach (['/api/v1/expenses', '/api/v1/finance/stats', '/api/v1/reports/revenue', '/api/v1/users', '/api/v1/invoices', self::CLINIC.'/reports?from=2026-01-01&to=2026-01-31', self::CLINIC.'/expenses', self::CLINIC.'/users', self::CLINIC.'/settings'] as $url) {
            $this->assertSame(403, $this->getJson($url)->status(), $url);
        }
    }

    // ---- The clinic's money ----------------------------------------------

    public function test_clinic_totals_are_exact_in_paisa_and_come_from_the_server(): void
    {
        $this->clinicAccount('receptionist');
        $serum = ClinicProduct::query()->create(['type' => 'product', 'name' => 'Serum', 'price' => 333.33, 'stock_quantity' => 10, 'low_stock_threshold' => 1, 'status' => 'active']);
        $peel = $this->treatment(['name' => 'Peel', 'price' => 0.1]);

        $invoice = $this->clinicBill([
            ['kind' => 'product', 'uuid' => $serum->uuid, 'quantity' => 3, 'unit_price' => 1],
            ['kind' => 'treatment', 'uuid' => $peel->uuid, 'quantity' => 2, 'unit_price' => 1],
            ['kind' => 'other', 'description' => 'Dressing', 'unit_price' => 0.2, 'quantity' => 1],
        ], ['discount' => 0.99, 'paid_amount' => 500.1, 'method' => 'cash'])->assertCreated()->json('data');

        // 999.99 + 0.20 + 0.20 - 0.99 = 999.40: the typed prices of listed items are ignored.
        $this->assertSame(['1000.39', '0.99', '999.40', '500.10', '499.30', 'partial'], [$invoice['subtotal'], $invoice['discount'], $invoice['total'], $invoice['paid_amount'], $invoice['remaining'], $invoice['status']]);
        $this->assertSame(7, $serum->fresh()->stock_quantity);

        // Paying more than is owed is refused; paying the rest closes it.
        $this->postJson(self::CLINIC."/invoices/{$invoice['uuid']}/payments", ['amount' => 499.31, 'method' => 'card'])->assertStatus(422);
        $paid = $this->postJson(self::CLINIC."/invoices/{$invoice['uuid']}/payments", ['amount' => 499.30, 'method' => 'card'])->assertOk()->json('data');
        $this->assertSame(['999.40', '0.00', 'paid'], [$paid['paid_amount'], $paid['remaining'], $paid['status']]);
        $this->assertCount(2, $this->getJson(self::CLINIC."/invoices/{$invoice['uuid']}")->json('data.payments'));
    }

    public function test_a_clinic_bill_refuses_impossible_amounts(): void
    {
        $this->clinicAccount('receptionist');
        $item = [['kind' => 'treatment', 'uuid' => $this->treatment()->uuid, 'quantity' => 1]];

        $this->clinicBill([['kind' => 'treatment', 'uuid' => $item[0]['uuid'], 'quantity' => 0]])->assertStatus(422);
        $this->clinicBill([['kind' => 'treatment', 'uuid' => $item[0]['uuid'], 'quantity' => -2]])->assertStatus(422);
        $this->clinicBill($item, ['discount' => -100])->assertStatus(422);
        $this->clinicBill($item, ['discount' => 6000.01])->assertStatus(422)->assertJsonValidationErrors('discount');
        $this->clinicBill($item, ['paid_amount' => 6000.01, 'method' => 'cash'])->assertStatus(422);
        $this->clinicBill($item, ['paid_amount' => 100])->assertStatus(422)->assertJsonValidationErrors('method');
        $this->clinicBill([['kind' => 'other', 'description' => 'Fee', 'unit_price' => -5, 'quantity' => 1]])->assertStatus(422);
        $this->clinicBill([['kind' => 'treatment', 'uuid' => '00000000-0000-4000-8000-000000000000', 'quantity' => 1]])->assertStatus(422);
        $this->assertSame(0, ClinicInvoice::query()->count());
    }

    public function test_an_old_clinic_bill_keeps_its_prices_when_the_price_list_changes(): void
    {
        $this->clinicAccount();
        $facial = $this->treatment();
        $invoice = $this->clinicBill([['kind' => 'treatment', 'uuid' => $facial->uuid, 'quantity' => 1]])->assertCreated()->json('data');

        $this->putJson(self::CLINIC."/treatments/{$facial->uuid}", ['name' => 'HydraFacial Deluxe', 'price' => 9000, 'duration_minutes' => 45, 'status' => 'active', 'price_type' => 'fixed'])->assertOk();

        $again = $this->getJson(self::CLINIC."/invoices/{$invoice['uuid']}")->assertOk()->json('data');
        $this->assertSame(['6000.00', 'HydraFacial', '6000.00'], [$again['total'], $again['items'][0]['description'], $again['items'][0]['unit_price']]);
    }

    public function test_a_cancelled_clinic_bill_gives_back_money_and_stock_once(): void
    {
        $this->clinicAccount();
        $cream = ClinicProduct::query()->create(['type' => 'product', 'name' => 'Cream', 'price' => 1000, 'stock_quantity' => 5, 'low_stock_threshold' => 1, 'status' => 'active']);
        $invoice = $this->clinicBill([['kind' => 'product', 'uuid' => $cream->uuid, 'quantity' => 2]], ['paid_amount' => 2000, 'method' => 'cash'])->assertCreated()->json('data');

        $this->postJson(self::CLINIC."/invoices/{$invoice['uuid']}/void", ['reason' => 'Returned unopened'])->assertOk();
        $this->postJson(self::CLINIC."/invoices/{$invoice['uuid']}/void", ['reason' => 'Twice'])->assertStatus(422);
        $this->postJson(self::CLINIC."/invoices/{$invoice['uuid']}/payments", ['amount' => 10, 'method' => 'cash'])->assertStatus(422);

        $this->assertSame(5, $cream->fresh()->stock_quantity);
        $day = '?from='.today()->toDateString().'&to='.today()->toDateString();
        $report = $this->getJson(self::CLINIC.'/reports'.$day)->assertOk()->json('data');
        $this->assertEquals([0, 0, 0], [$report['revenue'], $report['billed'], $report['invoices']]);
    }

    public function test_the_clinic_report_matches_its_bills_payments_and_expenses(): void
    {
        $this->clinicAccount();
        $t = $this->treatment();
        $this->clinicBill([['kind' => 'treatment', 'uuid' => $t->uuid, 'quantity' => 2]], ['paid_amount' => 7000, 'method' => 'cash'])->assertCreated();
        $this->clinicBill([['kind' => 'treatment', 'uuid' => $t->uuid, 'quantity' => 1]], ['discount' => 1000, 'paid_amount' => 5000, 'method' => 'card'])->assertCreated();
        ClinicExpense::query()->create(['title' => 'Rent', 'amount' => 3000, 'spent_on' => today(), 'method' => 'bank_transfer']);

        $r = $this->getJson(self::CLINIC.'/reports?from='.today()->toDateString().'&to='.today()->toDateString())->assertOk()->json('data');
        $this->assertEquals([12000, 3000, 9000, 17000, 5000, 2], [$r['revenue'], $r['expenses'], $r['net'], $r['billed'], $r['outstanding'], $r['invoices']]);
        $this->assertEquals(['cash' => 7000, 'card' => 5000], $r['by_method']);
    }

    public function test_a_payment_just_before_midnight_in_pakistan_counts_on_that_day(): void
    {
        config(['app.timezone' => 'Asia/Karachi']);
        date_default_timezone_set('Asia/Karachi');
        $this->clinicAccount();
        $t = $this->treatment(['price' => 1000]);

        $this->travelTo(\Carbon\Carbon::parse('2026-11-30 23:59:30', 'Asia/Karachi'));
        $this->clinicBill([['kind' => 'treatment', 'uuid' => $t->uuid, 'quantity' => 1]], ['paid_amount' => 1000, 'method' => 'cash'])->assertCreated();
        $this->travelTo(\Carbon\Carbon::parse('2026-12-01 00:00:30', 'Asia/Karachi'));
        $this->clinicBill([['kind' => 'treatment', 'uuid' => $t->uuid, 'quantity' => 2]], ['paid_amount' => 2000, 'method' => 'cash'])->assertCreated();

        $day = fn (string $d) => $this->getJson(self::CLINIC."/reports?from={$d}&to={$d}")->assertOk()->json('data');
        $this->assertEquals([1000, 1], [$day('2026-11-30')['revenue'], $day('2026-11-30')['invoices']]);
        $this->assertEquals([2000, 1], [$day('2026-12-01')['revenue'], $day('2026-12-01')['invoices']]);
        $this->assertSame(2, $this->getJson(self::CLINIC.'/invoices?from=2026-11-30&to=2026-12-01')->json('meta.total'));
        $this->assertSame(1, $this->getJson(self::CLINIC.'/invoices?from=2026-12-01&to=2026-12-01')->json('meta.total'));
    }

    // ---- The studio's bills ----------------------------------------------

    public function test_an_old_studio_bill_keeps_its_price_when_the_service_changes(): void
    {
        $this->actingAsBranchAdmin();
        $service = Service::factory()->create(['name' => 'Gel Manicure', 'price' => 2500, 'discount_price' => null]);
        $invoice = $this->postJson('/api/v1/pos/checkout', $this->posSale(['service_uuids' => [$service->uuid], 'payment_method' => 'cash']))->assertCreated()->json('data.invoice');

        $service->update(['price' => 4000, 'name' => 'Gel Manicure Plus']);

        $this->actingAsSuperAdmin();
        $again = $this->getJson("/api/v1/invoices/{$invoice['uuid']}")->assertOk()->json('data');
        $this->assertEquals([2500, 'Gel Manicure'], [$again['total'], $again['items'][0]['description']]);
    }

    // ---- Tampered requests -----------------------------------------------

    public function test_searches_treat_quotes_and_wildcards_as_text(): void
    {
        $this->clinicAccount();
        $this->patient('Ayesha');
        Customer::factory()->create(['name' => 'Hira']);

        foreach (["' OR 1=1 --", '%', '_', '%%', str_repeat('a', 500), '<script>alert(1)</script>', '"; DROP TABLE users; --'] as $term) {
            $this->assertSame([], $this->getJson(self::CLINIC.'/lookup/patients?search='.urlencode($term))->assertOk()->json('data'), $term);
            $this->assertSame(0, $this->getJson(self::CLINIC.'/patients?search='.urlencode($term))->assertOk()->json('meta.total'), $term);
        }

        $this->actingAsSuperAdmin();
        foreach (["' OR 1=1 --", '%', '_'] as $term) {
            $this->assertSame(0, $this->getJson('/api/v1/customers?search='.urlencode($term))->assertOk()->json('meta.total'), $term);
        }
        // A list where text is expected is ignored, not a server error.
        $this->getJson('/api/v1/customers?search[]=x')->assertOk();
        $this->getJson('/api/v1/invoices?search[]=x')->assertOk();
        $this->getJson('/api/v1/appointments?search[]=x')->assertOk();
        $this->clinicAccount();
        $this->getJson(self::CLINIC.'/patients?search[]=x')->assertOk();
    }

    public function test_unknown_or_foreign_records_answer_404_without_a_trace(): void
    {
        config(['app.debug' => false]);
        $this->clinicAccount();

        $response = $this->getJson(self::CLINIC.'/patients/00000000-0000-4000-8000-000000000000')->assertNotFound();
        $this->assertArrayNotHasKey('trace', $response->json());
        $this->assertArrayNotHasKey('exception', $response->json());
        $this->getJson(self::CLINIC.'/not-a-module')->assertNotFound();

        $this->actingAsBranchAdmin();
        $other = Invoice::factory()->create(['branch_id' => \App\Models\Branch::factory()->create()->id]);
        $this->assertContains($this->getJson("/api/v1/invoices/{$other->uuid}")->status(), [403, 404]);
    }

    public function test_no_account_answer_carries_a_password_or_token(): void
    {
        $this->actingAsSuperAdmin();
        User::factory()->posUser($this->defaultBranch)->create();
        $text = $this->getJson('/api/v1/users?per_page=50')->assertOk()->getContent().$this->getJson('/api/v1/auth/me')->assertOk()->getContent();

        foreach (['password', 'remember_token', '$2y$'] as $secret) {
            $this->assertStringNotContainsString($secret, $text);
        }
    }

    // ---- Uploads ---------------------------------------------------------

    /** An upload as a browser sends it: the server sees its bytes, not a faked type. */
    private function realUpload(string $name, string $bytes): UploadedFile
    {
        $path = tempnam(sys_get_temp_dir(), 'qa');
        file_put_contents($path, $bytes);

        return new UploadedFile($path, $name, null, null, true);
    }

    public function test_an_expense_receipt_is_stored_under_what_its_content_is(): void
    {
        Storage::fake('public');
        $this->actingAsSuperAdmin();
        // A real PDF named as a web page: kept so, it would be served from the site as HTML.
        $pdf = $this->realUpload('receipt.html', "%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n<script>alert(document.cookie)</script>");

        $this->postJson('/api/v1/expenses', ['title' => 'Rent', 'category' => 'rent', 'amount' => 5000, 'date' => today()->toDateString(), 'receipt' => $pdf])->assertCreated();

        $path = Expense::query()->sole()->receipt_path;
        $this->assertStringEndsWith('.pdf', $path);
        Storage::disk('public')->assertExists($path);
    }

    public function test_scripts_and_fake_images_are_refused_as_uploads(): void
    {
        Storage::fake('public');
        $this->actingAsSuperAdmin();

        $php = $this->realUpload('shell.php', '<?php echo 1;');
        $this->postJson('/api/v1/expenses', ['title' => 'X', 'category' => 'rent', 'amount' => 5, 'date' => today()->toDateString(), 'receipt' => $php])->assertStatus(422);

        $svg = $this->realUpload('logo.png', '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');
        // Starts like a JPEG, but is not one.
        $broken = $this->realUpload('photo.jpg', "\xFF\xD8\xFF\xE0\x00\x10JFIF\x00".str_repeat('x', 200));
        $this->clinicAccount();
        $this->postJson(self::CLINIC.'/staff', ['name' => 'Dr X', 'kind' => 'doctor', 'status' => 'active', 'image' => $svg])->assertStatus(422);
        $this->postJson(self::CLINIC.'/staff', ['name' => 'Dr X', 'kind' => 'doctor', 'status' => 'active', 'image' => $broken])->assertStatus(422)->assertJsonValidationErrors('image');
        $this->assertSame([], Storage::disk('public')->allFiles());
    }
}
