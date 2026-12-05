<?php

declare(strict_types=1);

namespace App\Models\Clinic;

use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/** Who the pharmacy buys from, and what the clinic owes them. */
class Supplier extends ClinicModel
{
    protected $table = 'clinic_suppliers';

    public const string MODULE = 'products';

    public const string LABEL = 'Supplier';

    public const array SEARCH = ['name', 'contact_person', 'phone'];

    public const array FILTERS = ['status'];

    public const array SORT = ['name', 'asc'];

    protected function casts(): array
    {
        return ['opening_balance' => 'decimal:2'];
    }

    public static function rules(?ClinicModel $existing): array
    {
        return [
            'name' => ['required', 'string', 'max:255', Rule::unique('clinic_suppliers', 'name')->ignore($existing?->id)->whereNull('deleted_at')],
            'contact_person' => ['nullable', 'string', 'max:120'],
            'phone' => ['nullable', 'string', 'max:40'],
            'email' => ['nullable', 'email', 'max:255'],
            'address' => ['nullable', 'string', 'max:255'],
            'opening_balance' => ['nullable', 'numeric', 'min:0', 'max:99999999'],
            'notes' => ['nullable', 'string', 'max:2000'],
            'status' => ['required', Rule::in(['active', 'inactive'])],
        ];
    }

    public static function prepare(array $data, ?ClinicModel $existing): array
    {
        $data['opening_balance'] = $data['opening_balance'] ?? $existing?->opening_balance ?? 0;

        return $data;
    }

    public function beforeDelete(): void
    {
        if (Purchase::query()->where('supplier_id', $this->id)->exists()) {
            throw ValidationException::withMessages(['supplier' => ['This supplier has purchases on record. Mark them inactive instead.']]);
        }
    }

    /** Owed = opening balance + purchases − returns − payments (+ refunds received back). */
    public function balance(): float
    {
        $purchases = (float) Purchase::query()->where('supplier_id', $this->id)->selectRaw('coalesce(sum(total - returned_amount), 0) as t')->value('t');
        $paid = (float) DB::table('clinic_supplier_payments')->where('supplier_id', $this->id)->whereNull('deleted_at')->sum('amount');

        return round((float) $this->opening_balance + $purchases - $paid, 2);
    }

    public function toApi(?User $user): array
    {
        return parent::toApi($user) + ['balance' => $this->balance()];
    }
}
