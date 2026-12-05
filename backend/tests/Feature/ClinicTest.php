<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Enums\UserRole;
use App\Models\Clinic\Appointment;
use App\Models\Clinic\Package;
use App\Models\Clinic\Patient;
use App\Models\Clinic\PatientPackage;
use App\Models\Clinic\Product;
use App\Models\Clinic\Setting;
use App\Models\Clinic\Staff;
use App\Models\Clinic\Treatment;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Routing\Middleware\ThrottleRequests;
use Illuminate\Routing\Route as RoutingRoute;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class ClinicTest extends TestCase
{
    use RefreshDatabase;

    private const string API = '/api/v1/clinic';

    private function actAs(string $clinicRole): User
    {
        $user = User::factory()->create(['role' => UserRole::ClinicStaff->value, 'clinic_role' => $clinicRole, 'branch_id' => null]);
        Sanctum::actingAs($user, ['*']);

        return $user;
    }

    private function patient(string $name = 'Sarah Khan', string $phone = '03001234567'): Patient
    {
        $patient = Patient::query()->create(Patient::prepare(['name' => $name, 'phone' => $phone], null));
        $patient->afterSave(true, null);

        return $patient->refresh();
    }

    private function treatment(string $name = 'Facial', int $price = 5000): Treatment
    {
        return Treatment::query()->create(['name' => $name, 'price' => $price, 'duration_minutes' => 30, 'status' => 'active', 'show_on_website' => true]);
    }

    private function product(array $over = []): Product
    {
        return Product::query()->create(['type' => 'product', 'name' => 'Sunscreen', 'price' => 1500, 'stock_quantity' => 10, 'low_stock_threshold' => 3, 'status' => 'active', ...$over]);
    }

    private function bill(array $over = []): \Illuminate\Testing\TestResponse
    {
        return $this->postJson(self::API.'/invoices', ['idempotency_key' => (string) Str::uuid(), ...$over]);
    }

    // ---- Who may go where ----

    public function test_clinic_accounts_reach_nothing_outside_the_clinic(): void
    {
        $this->withoutMiddleware(ThrottleRequests::class);
        $this->actAs('admin');
        $checked = 0;
        /** @var RoutingRoute $route */
        foreach (Route::getRoutes() as $route) {
            $uri = $route->uri();
            if (! in_array('auth:sanctum', $route->gatherMiddleware(), true) || preg_match('#^api/v1/(clinic|auth|profile)(/|$)#', $uri)) {
                continue;
            }
            $method = $route->methods()[0] === 'HEAD' ? 'GET' : $route->methods()[0];
            $path = '/'.preg_replace('/\{[^}]+\}/', (string) Str::uuid(), $uri);
            $this->json($method, $path)->assertStatus(403);
            $checked++;
        }
        $this->assertGreaterThan(150, $checked);
    }

    public function test_branch_admins_and_tills_cannot_enter_the_clinic(): void
    {
        $this->actingAsBranchAdmin();
        $this->getJson(self::API.'/dashboard')->assertStatus(403);
        $this->getJson(self::API.'/patients')->assertStatus(403);
        $this->actingAsPosUser();
        $this->getJson(self::API.'/patients')->assertStatus(403);
    }

    public function test_guests_are_turned_away(): void
    {
        $this->getJson(self::API.'/patients')->assertStatus(401);
        $this->getJson(self::API.'/photos/'.Str::uuid().'/file')->assertStatus(401);
    }

    public function test_each_role_gets_only_its_modules(): void
    {
        $matrix = [
            'doctor' => ['patients' => 200, 'consultations' => 200, 'photos' => 200, 'products' => 200, 'invoices' => 403, 'payments' => 403, 'expenses' => 403],
            'receptionist' => ['patients' => 200, 'consultations' => 403, 'assessments' => 403, 'sessions' => 403, 'photos' => 403, 'invoices' => 200, 'expenses' => 403],
            'pharmacist' => ['patients' => 200, 'appointments' => 403, 'consultations' => 403, 'photos' => 403, 'products' => 200, 'invoices' => 200, 'expenses' => 403],
            'admin' => ['patients' => 200, 'consultations' => 200, 'photos' => 200, 'invoices' => 200, 'expenses' => 200],
        ];
        foreach ($matrix as $role => $expected) {
            $this->actAs($role);
            foreach ($expected as $resource => $status) {
                $this->assertSame($status, $this->getJson(self::API."/{$resource}")->status(), "{$role} → {$resource}");
            }
            foreach (['reports?from=2026-11-01&to=2026-11-02', 'settings', 'users', 'audit'] as $adminOnly) {
                $this->assertSame($role === 'admin' ? 200 : 403, $this->getJson(self::API."/{$adminOnly}")->status(), "{$role} → {$adminOnly}");
            }
        }
    }

    public function test_view_only_modules_cannot_be_changed(): void
    {
        $this->actAs('doctor');
        $this->postJson(self::API.'/treatments', ['name' => 'X', 'price' => 1, 'duration_minutes' => 30, 'status' => 'active'])->assertStatus(403);
        $this->actAs('pharmacist');
        $this->postJson(self::API.'/patients', ['name' => 'X', 'phone' => '03001234567'])->assertStatus(403);
    }

    public function test_medical_history_is_for_clinical_staff_only(): void
    {
        $patient = $this->patient();
        $patient->update(['medical_history' => 'Asthma', 'allergies' => 'Penicillin']);

        $this->actAs('receptionist');
        $this->getJson(self::API."/patients/{$patient->uuid}")->assertOk()
            ->assertJsonMissingPath('data.medical_history')->assertJsonPath('data.allergies', 'Penicillin');
        $this->putJson(self::API."/patients/{$patient->uuid}", ['name' => 'Sarah Khan', 'phone' => '03001234567', 'medical_history' => 'changed'])->assertOk();
        $this->assertSame('Asthma', $patient->refresh()->medical_history);

        $this->actAs('doctor');
        $this->getJson(self::API."/patients/{$patient->uuid}")->assertJsonPath('data.medical_history', 'Asthma');
    }

    public function test_only_an_admin_deletes_and_a_patient_with_records_is_kept(): void
    {
        $patient = $this->patient();
        $this->actAs('doctor');
        $this->deleteJson(self::API."/patients/{$patient->uuid}")->assertStatus(403);

        $this->postJson(self::API.'/consultations', ['patient_uuid' => $patient->uuid, 'consulted_at' => '2026-11-24 10:00', 'complaint' => 'Acne', 'status' => 'completed'])->assertStatus(201);
        $this->actAs('admin');
        $this->deleteJson(self::API."/patients/{$patient->uuid}")->assertStatus(422);
        $other = $this->patient('New Person', '03007654321');
        $this->deleteJson(self::API."/patients/{$other->uuid}")->assertOk();
    }

    public function test_the_studio_never_manages_or_lists_clinic_accounts(): void
    {
        $clinic = User::factory()->create(['role' => UserRole::ClinicStaff->value, 'clinic_role' => 'doctor', 'branch_id' => null]);
        $this->actingAsSuperAdmin();
        $this->postJson('/api/v1/users', ['name' => 'A', 'email' => 'a@example.com', 'role' => 'clinic_staff', 'password' => 'Secret123', 'password_confirmation' => 'Secret123'])->assertStatus(422);
        $this->assertStringNotContainsString($clinic->uuid, $this->getJson('/api/v1/users?per_page=100')->getContent());
        $this->deleteJson("/api/v1/users/{$clinic->uuid}")->assertStatus(404);
    }

    public function test_a_clinic_account_signs_in_to_the_panel_and_not_to_a_till(): void
    {
        $user = User::factory()->create(['role' => UserRole::ClinicStaff->value, 'clinic_role' => 'doctor', 'branch_id' => null, 'password' => 'Secret123']);
        $this->postJson('/api/v1/auth/login', ['email' => $user->email, 'password' => 'Secret123', 'client' => 'admin'])->assertOk()->assertJsonPath('data.user.clinic_role', 'doctor');
        $this->postJson('/api/v1/auth/login', ['email' => $user->email, 'password' => 'Secret123', 'client' => 'pos'])->assertStatus(422);
    }

    public function test_switching_off_an_account_signs_it_out(): void
    {
        $user = User::factory()->create(['role' => UserRole::ClinicStaff->value, 'clinic_role' => 'doctor', 'branch_id' => null]);
        $user->createToken('admin-panel-session');
        $this->actingAsSuperAdmin();
        $this->putJson(self::API."/users/{$user->uuid}", ['name' => $user->name, 'email' => $user->email, 'clinic_role' => 'doctor', 'is_active' => false])->assertOk();
        $this->assertSame(0, $user->tokens()->count());
    }

    // ---- Patients and appointments ----

    public function test_a_patient_gets_a_file_number_and_is_searchable(): void
    {
        $this->actAs('receptionist');
        $this->postJson(self::API.'/patients', ['name' => 'Ayesha Malik', 'phone' => '+92 300 1112233', 'gender' => 'female'])
            ->assertStatus(201)->assertJsonPath('data.mrn', 'P-00001')->assertJsonMissingPath('data.id')->assertJsonMissingPath('data.phone_key');
        $this->getJson(self::API.'/patients?search=ayesha')->assertJsonPath('meta.total', 1);
        $this->getJson(self::API.'/patients?search=P-00001')->assertJsonPath('meta.total', 1);
        $this->getJson(self::API.'/patients?search=%25')->assertJsonPath('meta.total', 0);
        $this->postJson(self::API.'/patients', ['name' => 'X', 'phone' => '123'])->assertStatus(422)->assertJsonValidationErrors('phone');
    }

    public function test_a_doctor_cannot_be_booked_twice_for_the_same_time(): void
    {
        $this->actAs('receptionist');
        $doctor = Staff::query()->create(['name' => 'Dr. Ahmed Khan', 'kind' => 'doctor', 'status' => 'active']);
        $payload = ['patient_uuid' => $this->patient()->uuid, 'staff_uuid' => $doctor->uuid, 'type' => 'consultation', 'status' => 'confirmed', 'duration_minutes' => 30];

        $first = $this->postJson(self::API.'/appointments', [...$payload, 'scheduled_at' => '2026-12-01 10:00'])->assertStatus(201)->json('data.uuid');
        $this->postJson(self::API.'/appointments', [...$payload, 'scheduled_at' => '2026-12-01 10:15'])->assertStatus(422)->assertJsonValidationErrors('scheduled_at');
        $this->postJson(self::API.'/appointments', [...$payload, 'scheduled_at' => '2026-12-01 09:45'])->assertStatus(422);
        $this->postJson(self::API.'/appointments', [...$payload, 'scheduled_at' => '2026-12-01 10:30'])->assertStatus(201);
        // Re-saving the same appointment is not a clash with itself; a cancelled one frees the slot.
        $this->putJson(self::API."/appointments/{$first}", [...$payload, 'scheduled_at' => '2026-12-01 10:00', 'status' => 'cancelled'])->assertOk();
        $this->postJson(self::API.'/appointments', [...$payload, 'scheduled_at' => '2026-12-01 10:00'])->assertStatus(201);
    }

    // ---- Billing ----

    public function test_totals_come_from_the_price_list_and_stock_is_taken(): void
    {
        $this->actAs('receptionist');
        $product = $this->product();
        $response = $this->bill([
            'patient_uuid' => $this->patient()->uuid,
            'items' => [
                ['kind' => 'treatment', 'uuid' => $this->treatment()->uuid, 'quantity' => 1, 'unit_price' => 1],
                ['kind' => 'product', 'uuid' => $product->uuid, 'quantity' => 2, 'unit_price' => 1],
                ['kind' => 'consultation', 'description' => 'Consultation', 'unit_price' => 1999.99, 'quantity' => 1],
            ],
            'discount' => 500, 'paid_amount' => 4000, 'method' => 'cash',
        ])->assertStatus(201);

        $response->assertJsonPath('data.subtotal', '9999.99')->assertJsonPath('data.total', '9499.99')
            ->assertJsonPath('data.paid_amount', '4000.00')->assertJsonPath('data.remaining', '5499.99')->assertJsonPath('data.status', 'partial');
        $this->assertSame(8, $product->refresh()->stock_quantity);
        $this->assertMatchesRegularExpression('/^SC-\d{4}-\d{5}$/', $response->json('data.number'));

        $uuid = $response->json('data.uuid');
        $this->postJson(self::API."/invoices/{$uuid}/payments", ['amount' => 5500, 'method' => 'card'])->assertStatus(422);
        $this->postJson(self::API."/invoices/{$uuid}/payments", ['amount' => 5499.99, 'method' => 'card'])->assertOk()->assertJsonPath('data.status', 'paid');
        $this->postJson(self::API."/invoices/{$uuid}/payments", ['amount' => 1, 'method' => 'card'])->assertStatus(422);
    }

    public function test_a_repeated_request_makes_one_bill(): void
    {
        $this->actAs('receptionist');
        $product = $this->product();
        $body = ['idempotency_key' => 'same-key-123', 'items' => [['kind' => 'product', 'uuid' => $product->uuid, 'quantity' => 1]]];
        $a = $this->bill($body)->json('data.number');
        $b = $this->bill($body)->json('data.number');
        $this->assertSame($a, $b);
        $this->assertSame(9, $product->refresh()->stock_quantity);
        $this->assertSame(1, DB::table('clinic_invoices')->count());
    }

    public function test_a_refused_bill_leaves_no_trace(): void
    {
        $this->actAs('receptionist');
        $product = $this->product();
        $items = [['kind' => 'product', 'uuid' => $product->uuid, 'quantity' => 2]];
        $this->bill(['items' => [...$items, ['kind' => 'product', 'uuid' => $this->product(['name' => 'Cream', 'stock_quantity' => 1])->uuid, 'quantity' => 5]]])->assertStatus(422);
        $this->bill(['items' => $items, 'discount' => 3000.01])->assertStatus(422);
        $this->bill(['items' => $items, 'paid_amount' => 3000.01, 'method' => 'cash'])->assertStatus(422);
        $this->bill(['items' => $items, 'paid_amount' => 100])->assertStatus(422);
        $this->assertSame(10, $product->refresh()->stock_quantity);
        // Only each item's opening stock is on record: no bill, and no sale moved anything.
        $this->assertSame(0, DB::table('clinic_invoices')->count() + DB::table('clinic_stock_movements')->where('type', '!=', 'opening')->count());
    }

    public function test_expired_and_prescription_items_are_guarded(): void
    {
        $this->actAs('pharmacist');
        $expired = $this->product(['name' => 'Old', 'expires_on' => today()->subDay()]);
        $this->bill(['items' => [['kind' => 'product', 'uuid' => $expired->uuid, 'quantity' => 1]]])->assertStatus(422);
        $rx = $this->product(['name' => 'Isotretinoin', 'type' => 'pharmacy', 'requires_prescription' => true]);
        $items = [['kind' => 'product', 'uuid' => $rx->uuid, 'quantity' => 1]];
        $this->bill(['items' => $items])->assertStatus(422)->assertJsonValidationErrors('prescription_confirmed');
        $this->bill(['items' => $items, 'prescription_confirmed' => true])->assertStatus(201);
    }

    public function test_cancelling_returns_stock_and_money_and_is_for_admins(): void
    {
        $this->actAs('receptionist');
        $product = $this->product();
        $uuid = $this->bill(['items' => [['kind' => 'product', 'uuid' => $product->uuid, 'quantity' => 3]], 'paid_amount' => 4500, 'method' => 'cash'])->json('data.uuid');
        $this->postJson(self::API."/invoices/{$uuid}/void", ['reason' => 'mistake'])->assertStatus(403);

        $this->actAs('admin');
        $this->assertEquals(4500, $this->getJson(self::API.'/dashboard')->json('data.cards.revenue_today.value'));
        $this->postJson(self::API."/invoices/{$uuid}/void", ['reason' => 'mistake'])->assertOk()->assertJsonPath('data.status', 'void');
        $this->assertSame(10, $product->refresh()->stock_quantity);
        $this->assertEquals(0, $this->getJson(self::API.'/dashboard')->json('data.cards.revenue_today.value'));
        $this->postJson(self::API."/invoices/{$uuid}/void", ['reason' => 'again'])->assertStatus(422);
        $this->postJson(self::API."/invoices/{$uuid}/payments", ['amount' => 1, 'method' => 'cash'])->assertStatus(422);
    }

    public function test_invoices_and_payments_cannot_be_written_directly(): void
    {
        $this->actAs('admin');
        $this->putJson(self::API.'/invoices/'.Str::uuid(), ['total' => 1])->assertStatus(405);
        $this->postJson(self::API.'/payments', ['amount' => 1])->assertStatus(405);
        $this->postJson(self::API.'/patient-packages', [])->assertStatus(405);
        $this->putJson(self::API.'/products/'.$this->product()->uuid, [
            'type' => 'product', 'name' => 'Sunscreen', 'price' => 1500, 'low_stock_threshold' => 3, 'status' => 'active', 'stock_quantity' => 9999,
        ])->assertOk()->assertJsonPath('data.stock_quantity', 10);
    }

    // ---- Packages and sessions ----

    public function test_a_package_is_used_up_session_by_session(): void
    {
        $this->actAs('admin');
        $patient = $this->patient();
        $treatment = $this->treatment('Laser Hair', 8000);
        $package = Package::query()->create(['name' => 'Laser x2', 'treatment_id' => $treatment->id, 'sessions_count' => 2, 'validity_days' => 90, 'price' => 14000, 'status' => 'active']);
        $this->bill(['items' => [['kind' => 'package', 'uuid' => $package->uuid, 'quantity' => 1]]])->assertStatus(422)->assertJsonValidationErrors('patient_uuid');
        $invoice = $this->bill(['patient_uuid' => $patient->uuid, 'items' => [['kind' => 'package', 'uuid' => $package->uuid, 'quantity' => 1]]])->json('data.uuid');
        $bought = PatientPackage::query()->firstOrFail();

        $session = ['patient_uuid' => $patient->uuid, 'treatment_uuid' => $treatment->uuid, 'patient_package_uuid' => $bought->uuid, 'performed_at' => now()->format('Y-m-d H:i'), 'status' => 'completed'];
        $first = $this->postJson(self::API.'/sessions', $session)->assertStatus(201)->json('data.uuid');
        $this->getJson(self::API."/patient-packages/{$bought->uuid}")->assertJsonPath('data.sessions_left', 1);
        $this->postJson(self::API.'/sessions', [...$session, 'patient_uuid' => $this->patient('Other', '03009998887')->uuid])->assertStatus(422);
        $this->postJson(self::API.'/sessions', $session)->assertStatus(201);
        $this->assertSame('completed', $bought->refresh()->status);
        $this->postJson(self::API.'/sessions', $session)->assertStatus(422)->assertJsonValidationErrors('patient_package_uuid');
        // Used sessions keep the bill; taking one off the package gives it back.
        $this->postJson(self::API."/invoices/{$invoice}/void", ['reason' => 'refund'])->assertStatus(422);
        $this->putJson(self::API."/sessions/{$first}", [...$session, 'patient_package_uuid' => null])->assertOk();
        $this->assertSame('active', $bought->refresh()->status);
        $this->postJson(self::API.'/sessions', [...$session, 'performed_at' => now()->addDays(120)->format('Y-m-d H:i')])->assertStatus(422);
    }

    // ---- Stock ----

    public function test_stock_changes_are_recorded_and_never_go_below_zero(): void
    {
        $this->actAs('pharmacist');
        $uuid = $this->postJson(self::API.'/products', ['type' => 'pharmacy', 'name' => 'Gel', 'price' => 900, 'low_stock_threshold' => 2, 'status' => 'active', 'opening_stock' => 4])
            ->assertStatus(201)->assertJsonPath('data.stock_quantity', 4)->json('data.uuid');
        $this->postJson(self::API."/products/{$uuid}/stock", ['type' => 'adjustment', 'change' => -5, 'note' => 'broken'])->assertStatus(422);
        $this->postJson(self::API."/products/{$uuid}/stock", ['type' => 'restock', 'change' => -1])->assertStatus(422);
        $this->postJson(self::API."/products/{$uuid}/stock", ['type' => 'adjustment', 'change' => -2, 'note' => 'broken'])->assertOk()->assertJsonPath('data.is_low', true);
        $this->assertCount(2, $this->getJson(self::API."/products/{$uuid}/stock")->json('data'));
        $this->getJson(self::API.'/notifications')->assertJsonPath('data.unread', 1);
        $this->getJson(self::API.'/products?low=1')->assertJsonPath('meta.total', 1);
    }

    // ---- Photos ----

    public function test_photos_need_consent_stay_private_and_are_streamed_to_clinical_staff(): void
    {
        Storage::fake('local');
        Storage::fake('public');
        $this->actAs('doctor');
        $body = ['patient_uuid' => $this->patient()->uuid, 'stage' => 'before', 'taken_on' => today()->toDateString(), 'image' => UploadedFile::fake()->image('a.jpg', 400, 300)];
        $this->post(self::API.'/photos', $body, ['Accept' => 'application/json'])->assertStatus(422)->assertJsonValidationErrors('consent');
        $data = $this->post(self::API.'/photos', [...$body, 'consent' => '1', 'image' => UploadedFile::fake()->image('a.jpg', 400, 300)], ['Accept' => 'application/json'])->assertStatus(201)->json('data');

        $this->assertArrayNotHasKey('image_url', $data);
        $this->assertArrayNotHasKey('image_path', $data);
        $this->assertCount(1, Storage::disk('local')->allFiles('clinic-photos'));
        $this->assertSame([], Storage::disk('public')->allFiles());
        $file = $this->get(self::API."/photos/{$data['uuid']}/file")->assertOk();
        $this->assertStringContainsString('no-store', (string) $file->headers->get('Cache-Control'));
        $this->actAs('receptionist');
        $this->getJson(self::API."/photos/{$data['uuid']}/file")->assertStatus(403);
    }

    public function test_the_audit_trail_names_fields_but_never_copies_medical_details(): void
    {
        $this->actAs('doctor');
        $patient = $this->patient();
        $this->putJson(self::API."/patients/{$patient->uuid}", ['name' => 'Sarah Khan', 'phone' => '03001234567', 'medical_history' => 'SECRET-CONDITION'])->assertOk();
        $log = DB::table('clinic_audit_logs')->latest('id')->first();
        $this->assertStringContainsString('medical_history', $log->changed_fields);
        $this->assertStringNotContainsString('SECRET-CONDITION', json_encode(DB::table('clinic_audit_logs')->get()));
    }

    // ---- Dashboard, reports, website ----

    public function test_the_dashboard_hides_money_from_roles_without_billing(): void
    {
        $this->actAs('doctor');
        $this->getJson(self::API.'/dashboard')->assertOk()->assertJsonPath('data.cards.revenue_today', null)->assertJsonPath('data.revenue', null);
    }

    public function test_the_dashboard_counts_each_figure_in_one_query(): void
    {
        $this->actAs('admin');
        $this->patient();
        $this->patient('Ayesha Ali', '03007654321');
        $patient = $this->patient('Hina Raza', '03111234567');
        Patient::query()->whereKey($patient->id)->update(['created_at' => now()->subMonthsNoOverflow(2)]);
        foreach (['pending', 'confirmed', 'cancelled'] as $status) {
            Appointment::query()->create(['patient_id' => $patient->id, 'scheduled_at' => now()->setTime(12, 0), 'status' => $status, 'source' => 'walk_in']);
        }
        $product = $this->product(['stock_quantity' => 2]);
        $this->bill(['items' => [['kind' => 'product', 'uuid' => $product->uuid, 'quantity' => 1]], 'paid_amount' => 1500, 'method' => 'cash'])->assertStatus(201);

        DB::enableQueryLog();
        $data = $this->getJson(self::API.'/dashboard')->assertOk()->json('data');
        $queries = count(DB::getQueryLog());

        $this->assertSame(3, $data['cards']['patients']['value']);
        $this->assertSame(2, $data['cards']['appointments']['value']);
        $this->assertEquals(1500, $data['cards']['revenue_today']['value']);
        $this->assertEquals(1500, $data['revenue']['total']);
        $this->assertSame(1, $data['cards']['low_stock']['value']);
        $this->assertSame(3, $data['appointment_stats']['total']);
        $this->assertSame(1, $data['appointment_stats']['by_status']['cancelled']);
        // Figures, revenue by day, upcoming (with its people), popular, activity
        // and the request's own authentication: a fixed handful, not one per figure.
        $this->assertLessThanOrEqual(14, $queries);
    }

    public function test_reports_add_up(): void
    {
        $this->actAs('admin');
        $this->bill(['items' => [['kind' => 'treatment', 'uuid' => $this->treatment()->uuid, 'quantity' => 2]], 'paid_amount' => 6000, 'method' => 'cash'])->assertStatus(201);
        $this->postJson(self::API.'/expenses', ['title' => 'Rent', 'amount' => 1000, 'spent_on' => today()->toDateString(), 'method' => 'cash'])->assertStatus(201);
        \App\Models\Clinic\Expense::query()->create(['title' => 'Stored with a time', 'amount' => 500, 'spent_on' => today(), 'method' => 'cash']);
        $report = $this->getJson(self::API.'/reports?from='.today()->toDateString().'&to='.today()->toDateString())->assertOk()->json('data');
        $this->assertEquals([6000, 1500, 4500, 10000, 4000], [$report['revenue'], $report['expenses'], $report['net'], $report['billed'], $report['outstanding']]);
        $this->assertSame('Facial', $report['top_treatments'][0]['name']);
        $this->assertEquals(6000, array_sum(array_column($report['series'], 'amount')));
    }

    public function test_the_website_shows_only_what_is_public(): void
    {
        $this->treatment();
        Treatment::query()->create(['name' => 'Hidden', 'price' => 1, 'status' => 'active', 'show_on_website' => false]);
        Staff::query()->create(['name' => 'Dr. A', 'kind' => 'doctor', 'status' => 'active', 'show_on_website' => true, 'phone' => '0300555', 'email' => 'private@example.com']);
        $response = $this->getJson('/api/v1/public/clinic')->assertOk()->assertJsonCount(1, 'data.treatments')->assertJsonPath('data.treatments.0.price', null);
        $this->assertStringNotContainsString('private@example.com', $response->getContent());
        Setting::current()->update(['show_prices' => true]);
        $this->getJson('/api/v1/public/clinic')->assertJsonPath('data.treatments.0.price', '5000.00');
    }

    public function test_a_website_request_becomes_a_pending_appointment(): void
    {
        $this->travelTo('2026-11-24 09:00');
        Setting::current()->update(['business_hours' => ['wednesday' => ['closed' => false, 'open' => '10:00', 'close' => '18:00'], 'sunday' => ['closed' => true]]]);
        $patient = $this->patient();
        $patient->update(['email' => 'mine@example.com']);
        $body = ['name' => 'sarah khan', 'phone' => '0300-1234567', 'email' => 'other@example.com', 'treatment_uuid' => $this->treatment()->uuid, 'scheduled_at' => '2026-11-25 11:00', 'consent' => true];

        $this->postJson('/api/v1/public/clinic/appointments', $body)->assertStatus(201)->assertJsonMissingPath('data.patient');
        $appointment = Appointment::query()->firstOrFail();
        $this->assertSame(['pending', 'website', $patient->id], [$appointment->status, $appointment->source, $appointment->patient_id]);
        $this->assertSame('mine@example.com', $patient->refresh()->email);
        $this->assertSame(1, DB::table('clinic_notifications')->count());

        foreach ([['consent' => false], ['scheduled_at' => '2026-11-25 19:00'], ['scheduled_at' => '2026-11-29 11:00'], ['scheduled_at' => '2026-11-24 08:00'], ['website' => 'spam']] as $bad) {
            $this->postJson('/api/v1/public/clinic/appointments', [...$body, ...$bad])->assertStatus(422);
        }
    }

    public function test_website_booking_can_be_switched_off_and_is_rate_limited(): void
    {
        Setting::current()->update(['online_booking' => false]);
        $this->postJson('/api/v1/public/clinic/appointments', [])->assertStatus(403);
        for ($i = 0; $i < 6; $i++) {
            $last = $this->postJson('/api/v1/public/clinic/appointments', []);
        }
        $last->assertStatus(429);
    }

    public function test_settings_are_validated_and_saved(): void
    {
        $this->actAs('admin');
        $hours = ['monday' => ['closed' => false, 'open' => '18:00', 'close' => '10:00']];
        $this->putJson(self::API.'/settings', ['name' => 'Clinic', 'business_hours' => $hours])->assertStatus(422);
        $hours['monday'] = ['closed' => false, 'open' => '10:00', 'close' => '18:00'];
        $this->putJson(self::API.'/settings', ['name' => 'Clinic', 'business_hours' => $hours])->assertOk()->assertJsonPath('data.business_hours.monday.open', '10:00');
    }
}
