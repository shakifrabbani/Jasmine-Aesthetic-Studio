<?php

declare(strict_types=1);

namespace App\Models\Clinic;

use App\Models\User;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class Patient extends ClinicModel
{
    protected $table = 'clinic_patients';

    public const string MODULE = 'patients';

    public const string LABEL = 'Patient';

    public const array SEARCH = ['name', 'phone', 'mrn', 'email'];

    public const array FILTERS = ['status', 'gender'];

    public const ?string DATE = 'created_at';

    public const array CLINICAL_FIELDS = ['medical_history', 'skin_type', 'notes'];

    protected function casts(): array
    {
        return ['date_of_birth' => 'date:Y-m-d'];
    }

    public static function rules(?ClinicModel $existing): array
    {
        return [
            'name' => ['required', 'string', 'max:255'],
            'phone' => ['required', 'string', 'max:40', function (string $attribute, mixed $value, \Closure $fail): void {
                if ($problem = \App\Support\Phone::problem((string) $value)) {
                    $fail($problem);
                }
            }],
            'email' => ['nullable', 'email', 'max:255'],
            'gender' => ['nullable', Rule::in(['female', 'male', 'other'])],
            'date_of_birth' => ['nullable', 'date', 'before:tomorrow', 'after:1900-01-01'],
            'city' => ['nullable', 'string', 'max:80'],
            'address' => ['nullable', 'string', 'max:255'],
            'allergies' => ['nullable', 'string', 'max:1000'],
            'medical_history' => ['nullable', 'string', 'max:5000'],
            'skin_type' => ['nullable', 'string', 'max:20'],
            'notes' => ['nullable', 'string', 'max:5000'],
            'status' => ['nullable', Rule::in(['active', 'inactive'])],
        ];
    }

    public static function prepare(array $data, ?ClinicModel $existing): array
    {
        $data['status'] ??= $existing?->status ?? 'active';
        $data['phone_key'] = \App\Support\Phone::normalize($data['phone'] ?? null);

        return $data;
    }

    public function afterSave(bool $created, ?User $user): void
    {
        if ($created) {
            $this->forceFill(['mrn' => 'P-'.str_pad((string) $this->id, 5, '0', STR_PAD_LEFT)])->saveQuietly();
        }
    }

    public function beforeDelete(): void
    {
        if (Invoice::query()->where('patient_id', $this->id)->exists() || Consultation::query()->where('patient_id', $this->id)->exists()) {
            throw ValidationException::withMessages(['patient' => ['This patient has medical records or invoices. Mark the file inactive instead.']]);
        }
    }

    public function summary(): array
    {
        return ['mrn' => $this->mrn, 'phone' => $this->phone];
    }
}
