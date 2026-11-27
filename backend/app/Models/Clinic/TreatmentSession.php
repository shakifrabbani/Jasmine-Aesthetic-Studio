<?php

declare(strict_types=1);

namespace App\Models\Clinic;

use App\Models\User;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class TreatmentSession extends ClinicModel
{
    protected $table = 'clinic_treatment_sessions';

    public const string MODULE = 'sessions';

    public const string LABEL = 'Treatment session';

    public const array SEARCH = ['area', 'notes'];

    public const bool SEARCH_PATIENT = true;

    public const array FILTERS = ['status'];

    public const ?string DATE = 'performed_at';

    public const array SORT = ['performed_at', 'desc'];

    public const array REFS = [
        'patient_uuid' => ['patient_id', Patient::class, true],
        'staff_uuid' => ['staff_id', Staff::class, false],
        'treatment_uuid' => ['treatment_id', Treatment::class, true],
        'patient_package_uuid' => ['patient_package_id', PatientPackage::class, false],
    ];

    public const array LOADS = ['patient', 'staff', 'treatment', 'patientPackage'];

    protected function casts(): array
    {
        return ['performed_at' => 'datetime'];
    }

    public function patientPackage(): \Illuminate\Database\Eloquent\Relations\BelongsTo
    {
        return $this->belongsTo(PatientPackage::class);
    }

    public static function rules(?ClinicModel $existing): array
    {
        return [
            'performed_at' => ['required', 'date'],
            'area' => ['nullable', 'string', 'max:255'],
            'device_settings' => ['nullable', 'string', 'max:255'],
            'notes' => ['nullable', 'string', 'max:5000'],
            'status' => ['required', Rule::in(['scheduled', 'completed', 'cancelled'])],
        ];
    }

    public static function prepare(array $data, ?ClinicModel $existing): array
    {
        $data['performed_at'] = \App\Support\SalonTime::parse((string) $data['performed_at']);

        if (! empty($data['patient_package_id'])) {
            // Locked, so two sessions saved together can't share the last one.
            $package = PatientPackage::query()->lockForUpdate()->findOrFail($data['patient_package_id']);
            $problem = match (true) {
                (int) $package->patient_id !== (int) $data['patient_id'] => 'This package belongs to another patient.',
                $package->status === 'cancelled' => 'This package was cancelled.',
                $data['status'] !== 'completed' => null,
                $package->isExpired($data['performed_at']) => 'This package had expired by that date.',
                $package->sessions()->where('status', 'completed')->when($existing, fn ($q) => $q->whereKeyNot($existing->getKey()))->count() >= $package->sessions_total => 'All sessions in this package have been used.',
                default => null,
            };
            if ($problem) {
                throw ValidationException::withMessages(['patient_package_uuid' => [$problem]]);
            }
        }

        return $data;
    }

    public function afterSave(bool $created, ?User $user): void
    {
        // Moving a session off a package gives that package its session back.
        $ids = array_unique(array_filter([$this->patient_package_id, $this->getPrevious()['patient_package_id'] ?? null]));
        foreach (PatientPackage::query()->whereKey($ids)->where('status', '!=', 'cancelled')->get() as $package) {
            $package->update(['status' => $package->sessionsUsed() >= $package->sessions_total ? 'completed' : 'active']);
        }
    }
}
