<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1\Clinic;

use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Models\Clinic\Invoice;
use App\Models\Clinic\Patient;
use App\Models\Clinic\PrescriptionItem;
use App\Models\Clinic\Setting;
use App\Models\User;
use App\Services\ClinicBilling;
use App\Services\ClinicReports;
use App\Support\ClinicAccess;
use App\Support\ClinicLog;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpFoundation\Response;

/** The clinic's dashboard, billing, reports, settings, accounts, inbox and audit trail. */
class ClinicController extends Controller
{
    public function __construct(private readonly ClinicBilling $billing, private readonly ClinicReports $reports) {}

    /** What this account may do, for the admin panel's menu. */
    public function me(Request $request): JsonResponse
    {
        return $this->success([
            'role' => $request->user()->isSuperAdmin() ? 'super_admin' : ClinicAccess::roleOf($request->user()),
            'is_admin' => ClinicAccess::isAdmin($request->user()),
            'permissions' => ClinicAccess::permissions($request->user()),
            'clinic' => Setting::current()->only(['name', 'phone', 'email', 'address', 'city', 'invoice_footer']),
        ]);
    }

    public function dashboard(Request $request): JsonResponse
    {
        $this->allow($request, 'dashboard');

        return $this->success($this->reports->dashboard($request->user(), $request->query('range') === 'week' ? 'week' : 'month'));
    }

    public function report(Request $request): JsonResponse
    {
        $this->allow($request, 'reports');
        $data = $request->validate(['from' => ['required', 'date_format:Y-m-d'], 'to' => ['required', 'date_format:Y-m-d', 'after_or_equal:from']]);

        return $this->success($this->reports->summary(Carbon::parse($data['from'])->startOfDay(), Carbon::parse($data['to'])->endOfDay()));
    }

    // ---- Billing ----

    public function storeInvoice(Request $request): JsonResponse
    {
        $this->allow($request, 'billing', 'manage');
        $data = $request->validate([
            'idempotency_key' => ['required', 'string', 'min:8', 'max:64'],
            'patient_uuid' => ['nullable', 'uuid'],
            'items' => ['required', 'array', 'min:1', 'max:60'],
            'items.*.kind' => ['required', Rule::in(['treatment', 'product', 'package', 'consultation', 'other'])],
            'items.*.uuid' => ['nullable', 'uuid'],
            'items.*.description' => ['required_if:items.*.kind,consultation,other', 'nullable', 'string', 'max:255'],
            'items.*.unit_price' => ['required_if:items.*.kind,consultation,other', 'nullable', 'numeric', 'min:0', 'max:9999999'],
            // A treatment priced by option (e.g. a body area), the option chosen.
            'items.*.option' => ['nullable', 'string', 'max:60'],
            'items.*.quantity' => ['required', 'integer', 'min:1', 'max:500'],
            // A medicine given against the doctor's prescription (GET patients/{uuid}/medicines-due).
            'items.*.prescription_item_uuid' => ['nullable', 'uuid'],
            // A medicine sold in one of its packs (strip, box…); quantity is then in that pack.
            'items.*.unit_uuid' => ['nullable', 'uuid'],
            'discount' => ['nullable', 'numeric', 'min:0', 'max:9999999'],
            'paid_amount' => ['nullable', 'numeric', 'min:0', 'max:99999999'],
            'method' => [Rule::requiredIf((float) $request->input('paid_amount') > 0), 'nullable', Rule::in(ClinicBilling::METHODS)],
            'reference' => ['nullable', 'string', 'max:255'],
            'notes' => ['nullable', 'string', 'max:1000'],
            'prescription_confirmed' => ['boolean'],
        ]);

        $patient = null;
        if (! empty($data['patient_uuid'])) {
            $patient = Patient::query()->where('uuid', $data['patient_uuid'])->first()
                ?? throw ValidationException::withMessages(['patient_uuid' => ['This patient no longer exists.']]);
        }

        return $this->created($this->billing->create($data, $patient, $request->user())->toApi($request->user()), 'Invoice saved.');
    }

    /**
     * The medicines the doctor prescribed this patient that haven't all been
     * given yet, for the till to dispense. Whoever bills sees them; nothing
     * else from the consultation (no complaint, no diagnosis) is sent.
     */
    public function medicinesDue(Request $request, string $uuid): JsonResponse
    {
        $this->allow($request, 'billing', 'manage');
        $patient = Patient::query()->where('uuid', $uuid)->firstOrFail();

        return $this->success(PrescriptionItem::query()->due()->where('patient_id', $patient->id)->whereHas('consultation')
            ->with(['product.units', 'product.stockBatches', 'consultation.staff'])->orderByDesc('id')->limit(100)->get()
            ->map(fn (PrescriptionItem $item) => $item->toCounter())->all());
    }

    public function payInvoice(Request $request, string $uuid): JsonResponse
    {
        $this->allow($request, 'billing', 'manage');
        $data = $request->validate([
            'amount' => ['required', 'numeric', 'min:0.01', 'max:99999999'],
            'method' => ['required', Rule::in(ClinicBilling::METHODS)],
            'reference' => ['nullable', 'string', 'max:255'],
        ]);

        return $this->success($this->billing->pay($this->invoice($uuid), $data, $request->user())->toApi($request->user()), 'Payment recorded.');
    }

    public function voidInvoice(Request $request, string $uuid): JsonResponse
    {
        abort_unless(ClinicAccess::isAdmin($request->user()), Response::HTTP_FORBIDDEN, 'Only a clinic admin can cancel an invoice.');
        $data = $request->validate(['reason' => ['required', 'string', 'min:3', 'max:255']]);

        return $this->success($this->billing->void($this->invoice($uuid), $data['reason'], $request->user())->toApi($request->user()), 'Invoice cancelled.');
    }

    private function invoice(string $uuid): Invoice
    {
        return Invoice::query()->where('uuid', $uuid)->firstOrFail();
    }

    // ---- Settings ----

    public function settings(Request $request): JsonResponse
    {
        $this->allow($request, 'settings');

        return $this->success(Setting::current()->makeHidden(['id', 'created_at', 'updated_at']));
    }

    public function updateSettings(Request $request): JsonResponse
    {
        $this->allow($request, 'settings', 'manage');
        $days = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
        $rules = [
            'name' => ['required', 'string', 'max:255'],
            'tagline' => ['nullable', 'string', 'max:255'],
            'about' => ['nullable', 'string', 'max:5000'],
            'phone' => ['nullable', 'string', 'max:40'],
            'whatsapp' => ['nullable', 'string', 'max:40'],
            'email' => ['nullable', 'email', 'max:255'],
            'address' => ['nullable', 'string', 'max:255'],
            'city' => ['nullable', 'string', 'max:80'],
            'invoice_footer' => ['nullable', 'string', 'max:255'],
            'online_booking' => ['boolean'],
            'show_prices' => ['boolean'],
            'business_hours' => ['nullable', 'array'],
            'social_links' => ['nullable', 'array:facebook,instagram,tiktok,youtube'],
            'social_links.*' => ['nullable', 'url:https', 'max:255'],
        ];
        foreach ($days as $day) {
            $rules["business_hours.{$day}.closed"] = ['boolean'];
            $rules["business_hours.{$day}.open"] = ["required_if:business_hours.{$day}.closed,false", 'nullable', 'date_format:H:i'];
            $rules["business_hours.{$day}.close"] = ["required_if:business_hours.{$day}.closed,false", 'nullable', 'date_format:H:i', "after:business_hours.{$day}.open"];
        }
        $settings = Setting::current();
        $settings->fill($request->validate($rules));
        $changed = array_keys($settings->getDirty());
        $settings->save();
        ClinicLog::audit($request->user(), 'updated', 'settings', 'Clinic settings updated', null, $changed);

        return $this->success($settings->makeHidden(['id', 'created_at', 'updated_at']), 'Settings saved.');
    }

    // ---- Accounts ----

    public function users(Request $request): JsonResponse
    {
        $this->allow($request, 'users');

        return $this->success(User::query()->where('role', UserRole::ClinicStaff->value)->orderBy('name')->get()->map(fn (User $u) => $this->userData($u)));
    }

    public function storeUser(Request $request): JsonResponse
    {
        $this->allow($request, 'users', 'manage');
        $data = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'email', 'max:255', Rule::unique('users', 'email')],
            'clinic_role' => ['required', Rule::in(array_keys(ClinicAccess::ROLES))],
            'password' => ['required', Password::min(8)->mixedCase()->numbers()],
            'is_active' => ['boolean'],
        ]);
        $user = User::query()->create([...$data, 'role' => UserRole::ClinicStaff->value, 'branch_id' => null, 'is_active' => $data['is_active'] ?? true]);
        ClinicLog::audit($request->user(), 'created', 'users', "Account added: {$user->name}");

        return $this->created($this->userData($user), 'Account created.');
    }

    public function updateUser(Request $request, string $uuid): JsonResponse
    {
        $this->allow($request, 'users', 'manage');
        $user = User::query()->where('role', UserRole::ClinicStaff->value)->where('uuid', $uuid)->firstOrFail();
        $data = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'email', 'max:255', Rule::unique('users', 'email')->ignore($user->id)],
            'clinic_role' => ['required', Rule::in(array_keys(ClinicAccess::ROLES))],
            'password' => ['nullable', Password::min(8)->mixedCase()->numbers()],
            'is_active' => ['required', 'boolean'],
        ]);
        if ($user->is($request->user()) && (! $data['is_active'] || $data['clinic_role'] !== $user->clinic_role)) {
            throw ValidationException::withMessages(['clinic_role' => ['You cannot change your own role or switch off your own account.']]);
        }
        if (empty($data['password'])) {
            unset($data['password']);
        }
        $user->fill($data);
        // A changed password, role or email, or a switched-off account, signs it out everywhere.
        $signOut = $user->isDirty(['email', 'password', 'clinic_role', 'is_active']);
        $changed = array_keys($user->getDirty());
        $user->save();
        if ($signOut) {
            $user->tokens()->delete();
        }
        ClinicLog::audit($request->user(), 'updated', 'users', "Account updated: {$user->name}", null, $changed);

        return $this->success($this->userData($user), 'Account updated.');
    }

    private function userData(User $user): array
    {
        return [
            'uuid' => $user->uuid, 'name' => $user->name, 'email' => $user->email, 'clinic_role' => $user->clinic_role,
            'role_label' => ClinicAccess::ROLES[$user->clinic_role] ?? 'Clinic', 'is_active' => $user->is_active, 'last_login_at' => $user->last_login_at,
        ];
    }

    // ---- Inbox and audit trail ----

    public function notifications(Request $request): JsonResponse
    {
        $this->allow($request, 'notifications');
        $modules = array_keys(ClinicAccess::permissions($request->user()));
        $query = DB::table('clinic_notifications')->whereIn('module', $modules);

        return $this->success([
            'unread' => (clone $query)->whereNull('read_at')->count(),
            'items' => $query->orderByDesc('id')->limit(50)->get(['uuid', 'module', 'title', 'body', 'read_at', 'created_at'])
                ->map(fn ($n) => [...(array) $n, 'created_at' => Carbon::parse($n->created_at)->toIso8601String()]),
        ]);
    }

    public function readNotifications(Request $request): JsonResponse
    {
        $this->allow($request, 'notifications');
        $modules = array_keys(ClinicAccess::permissions($request->user()));
        DB::table('clinic_notifications')->whereIn('module', $modules)->whereNull('read_at')->update(['read_at' => now()]);

        return $this->success(null, 'All read.');
    }

    public function audit(Request $request): JsonResponse
    {
        $this->allow($request, 'audit');
        $page = DB::table('clinic_audit_logs as a')->leftJoin('users as u', 'u.id', '=', 'a.user_id')
            ->when($request->query('module'), fn ($q, $module) => $q->where('a.module', $module))
            ->orderByDesc('a.id')
            ->paginate(min(100, max(1, $request->integer('per_page', 20))), ['a.action', 'a.module', 'a.description', 'a.changed_fields', 'a.ip', 'a.created_at', 'u.name as user']);

        return $this->success($page->through(fn ($row) => [
            ...(array) $row, 'changed_fields' => json_decode((string) $row->changed_fields, true) ?? [], 'created_at' => Carbon::parse($row->created_at)->toIso8601String(),
        ]));
    }

    private function allow(Request $request, string $module, string $ability = 'view'): void
    {
        abort_unless(ClinicAccess::can($request->user(), $module, $ability), Response::HTTP_FORBIDDEN, 'Your clinic role does not allow this.');
    }
}
