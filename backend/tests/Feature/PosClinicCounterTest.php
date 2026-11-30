<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Enums\UserRole;
use App\Models\Clinic\Invoice;
use App\Models\Clinic\Patient;
use App\Models\Clinic\Setting;
use App\Models\Clinic\Treatment;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/** One desktop app for both businesses: a POS login the Super Admin allows the clinic bills it at the shared counter. */
class PosClinicCounterTest extends TestCase
{
    use RefreshDatabase;

    private const string API = '/api/v1/clinic';

    private function counter(bool $clinic = true): User
    {
        $user = User::factory()->posUser($this->defaultBranch)->create(['pos_clinic' => $clinic]);
        Sanctum::actingAs($user, ['*']);

        return $user;
    }

    private function login(array $over = []): array
    {
        return [
            'name' => 'Front counter', 'email' => 'counter@jasmine.test', 'role' => 'pos_user', 'branch_uuid' => $this->defaultBranch->uuid,
            'password' => 'Counter123', 'password_confirmation' => 'Counter123', ...$over,
        ];
    }

    public function test_only_the_super_admin_lets_a_pos_login_bill_the_clinic(): void
    {
        $this->actingAsSuperAdmin();
        $uuid = $this->postJson('/api/v1/users', $this->login(['pos_clinic' => true]))->assertCreated()->assertJsonPath('data.pos_clinic', true)->json('data.uuid');

        $this->actingAsBranchAdmin();
        $other = $this->postJson('/api/v1/users', $this->login(['email' => 'till2@jasmine.test', 'pos_clinic' => true]))->assertCreated()->assertJsonPath('data.pos_clinic', false)->json('data.uuid');
        // A Branch Admin editing the login neither grants nor takes it away.
        $this->putJson("/api/v1/users/{$uuid}", ['name' => 'Front counter', 'email' => 'counter@jasmine.test', 'role' => 'pos_user', 'pos_clinic' => false])->assertOk();
        $this->putJson("/api/v1/users/{$other}", ['name' => 'Till 2', 'email' => 'till2@jasmine.test', 'role' => 'pos_user', 'pos_clinic' => true])->assertOk();

        $this->assertTrue(User::query()->where('uuid', $uuid)->value('pos_clinic'));
        $this->assertFalse(User::query()->where('uuid', $other)->value('pos_clinic'));

        $this->actingAsSuperAdmin();
        $this->putJson("/api/v1/users/{$uuid}", ['name' => 'Front counter', 'email' => 'counter@jasmine.test', 'role' => 'pos_user', 'branch_uuid' => $this->defaultBranch->uuid, 'pos_clinic' => false])->assertOk()->assertJsonPath('data.pos_clinic', false);
    }

    public function test_the_till_learns_from_its_session_whether_it_bills_the_clinic(): void
    {
        Setting::current()->update(['name' => 'Jasmine Skin Clinic', 'phone' => '0311 2222505', 'invoice_footer' => 'Get well soon']);

        $this->counter(false);
        $this->getJson('/api/v1/pos/session')->assertOk()->assertJsonPath('data.clinic', null);
        $this->getJson(self::API.'/patients')->assertStatus(403);

        $this->counter();
        $this->getJson('/api/v1/pos/session')->assertOk()
            ->assertJsonPath('data.clinic.name', 'Jasmine Skin Clinic')
            ->assertJsonPath('data.clinic.invoice_footer', 'Get well soon')
            ->assertJsonPath('data.clinic.payment_methods.0', 'cash');
        $this->getJson(self::API.'/me')->assertOk()->assertJsonPath('data.role', 'counter')->assertJsonPath('data.is_admin', false);
    }

    public function test_the_counter_bills_and_registers_patients_but_sees_nothing_medical(): void
    {
        $this->counter();
        $treatment = Treatment::query()->create(['name' => 'HydraFacial', 'price' => 6000, 'duration_minutes' => 45, 'status' => 'active', 'show_on_website' => true]);

        $patient = $this->postJson(self::API.'/patients', ['name' => 'Ayesha', 'phone' => '0300 1234567'])->assertCreated()->json('data');
        Patient::query()->where('uuid', $patient['uuid'])->update(['medical_history' => 'Asthma']);
        $this->assertArrayNotHasKey('medical_history', $this->getJson(self::API.'/patients/'.$patient['uuid'])->assertOk()->json('data'));

        $invoice = $this->postJson(self::API.'/invoices', [
            'idempotency_key' => 'counter-bill-0001', 'patient_uuid' => $patient['uuid'],
            'items' => [['kind' => 'treatment', 'uuid' => $treatment->uuid, 'quantity' => 1]],
            'paid_amount' => 4000, 'method' => 'cash',
        ])->assertCreated()->assertJsonPath('data.total', '6000.00')->assertJsonPath('data.remaining', '2000.00')->json('data');

        $this->postJson(self::API."/invoices/{$invoice['uuid']}/payments", ['amount' => 2000, 'method' => 'card'])->assertOk()->assertJsonPath('data.remaining', '0.00');
        $this->getJson(self::API.'/invoices')->assertOk()->assertJsonPath('data.0.number', $invoice['number']);
        $this->getJson(self::API.'/appointments')->assertOk();

        // Not the counter's: clinical records, the money overview, cancelling, the price list itself.
        $this->getJson(self::API.'/consultations')->assertStatus(403);
        $this->getJson(self::API.'/dashboard')->assertStatus(403);
        $this->getJson(self::API.'/expenses')->assertStatus(403);
        $this->postJson(self::API."/invoices/{$invoice['uuid']}/void", ['reason' => 'mistake'])->assertStatus(403);
        $this->putJson(self::API."/treatments/{$treatment->uuid}", ['name' => 'Cheap', 'price' => 1])->assertStatus(403);
        $this->assertSame(1, Invoice::query()->count());
    }

    public function test_a_branch_admin_cannot_take_over_a_login_that_bills_the_clinic(): void
    {
        $till = User::factory()->posUser($this->defaultBranch)->create(['pos_clinic' => true, 'email' => 'shared@jasmine.test']);
        $this->actingAsBranchAdmin();
        $password = ['password' => 'Taken0ver', 'password_confirmation' => 'Taken0ver'];

        $this->postJson("/api/v1/users/{$till->uuid}/reset-password", $password)->assertStatus(422)->assertJsonValidationErrors('password');
        $this->putJson("/api/v1/users/{$till->uuid}", ['name' => 'Shared', 'email' => 'mine@jasmine.test', 'role' => 'pos_user'])->assertStatus(422)->assertJsonValidationErrors('email');
        // Switching it off is still theirs to do.
        $this->putJson("/api/v1/users/{$till->uuid}", ['name' => 'Shared', 'email' => 'shared@jasmine.test', 'role' => 'pos_user', 'is_active' => false])->assertOk();

        $this->actingAsSuperAdmin();
        $this->postJson("/api/v1/users/{$till->uuid}/reset-password", $password)->assertOk();
    }

    public function test_a_day_at_the_counter_an_appointment_is_confirmed_and_closed(): void
    {
        $this->counter();
        $patient = $this->postJson(self::API.'/patients', ['name' => 'Ayesha', 'phone' => '0300 1234567'])->json('data.uuid');
        $row = $this->postJson(self::API.'/appointments', ['patient_uuid' => $patient, 'type' => 'consultation', 'scheduled_at' => '2026-12-01 22:30', 'status' => 'pending', 'notes' => 'First visit'])->assertCreated()->json('data');

        // What the till sends back is what the API gave it: the time must not move.
        foreach (['confirmed', 'completed'] as $status) {
            $row = $this->putJson(self::API."/appointments/{$row['uuid']}", ['patient_uuid' => $row['patient']['uuid'], 'type' => $row['type'], 'scheduled_at' => $row['scheduled_at'], 'duration_minutes' => $row['duration_minutes'], 'notes' => $row['notes'], 'status' => $status])
                ->assertOk()->assertJsonPath('data.status', $status)->assertJsonPath('data.notes', 'First visit')->json('data');
        }
        $list = $this->getJson(self::API.'/appointments?from=2026-12-01&to=2026-12-01')->assertOk()->json('data');
        $this->assertSame(['Ayesha'], array_column(array_column($list, 'patient'), 'name'));
        $this->assertSame($row['scheduled_at'], $list[0]['scheduled_at']);
    }

    public function test_switching_the_login_off_closes_the_clinic_too(): void
    {
        $user = $this->counter();
        $user->update(['is_active' => false]);

        $this->getJson(self::API.'/patients')->assertStatus(403);
    }

    public function test_the_clinic_account_kinds_are_unchanged(): void
    {
        $this->actingAsSuperAdmin();
        // "counter" is not a role the clinic hands out to its own accounts.
        $this->postJson(self::API.'/users', ['name' => 'X', 'email' => 'x@jasmine.test', 'password' => 'Secret123', 'clinic_role' => 'counter'])->assertStatus(422);
        $this->assertSame(0, User::query()->where('role', UserRole::ClinicStaff->value)->count());
    }
}
