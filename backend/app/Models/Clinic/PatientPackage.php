<?php

declare(strict_types=1);

namespace App\Models\Clinic;

use App\Models\User;
use Illuminate\Validation\Rule;

/** A package a patient bought: how many sessions it covers and how many are left. */
class PatientPackage extends ClinicModel
{
    protected $table = 'clinic_patient_packages';

    public const string MODULE = 'packages';

    public const string LABEL = 'Patient package';

    public const array SEARCH = ['name'];

    public const bool SEARCH_PATIENT = true;

    public const array FILTERS = ['status'];

    public const ?string DATE = 'purchased_on';

    public const array SORT = ['purchased_on', 'desc'];

    public const array LOADS = ['patient'];

    protected function casts(): array
    {
        return ['price' => 'decimal:2', 'sessions_total' => 'integer', 'purchased_on' => 'date:Y-m-d', 'expires_on' => 'date:Y-m-d'];
    }

    /** Sold through billing, so only the expiry date and status are edited here. */
    public static function rules(?ClinicModel $existing): array
    {
        return [
            'expires_on' => ['nullable', 'date'],
            'status' => ['required', Rule::in(['active', 'completed', 'cancelled'])],
        ];
    }

    public function sessions(): \Illuminate\Database\Eloquent\Relations\HasMany
    {
        return $this->hasMany(TreatmentSession::class);
    }

    public function sessionsUsed(): int
    {
        return $this->sessions()->where('status', 'completed')->count();
    }

    public function isExpired(?\Illuminate\Support\Carbon $on = null): bool
    {
        return $this->expires_on !== null && ($on ?? now())->copy()->startOfDay()->gt($this->expires_on);
    }

    public function toApi(?User $user): array
    {
        $used = $this->sessionsUsed();

        return parent::toApi($user) + [
            'sessions_used' => $used,
            'sessions_left' => max(0, $this->sessions_total - $used),
            'is_expired' => $this->isExpired(),
        ];
    }
}
