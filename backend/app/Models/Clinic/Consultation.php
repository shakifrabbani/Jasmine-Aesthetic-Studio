<?php

declare(strict_types=1);

namespace App\Models\Clinic;

use Illuminate\Validation\Rule;

class Consultation extends ClinicModel
{
    protected $table = 'clinic_consultations';

    public const string MODULE = 'consultations';

    public const string LABEL = 'Consultation';

    public const array SEARCH = ['complaint', 'diagnosis'];

    public const bool SEARCH_PATIENT = true;

    public const array FILTERS = ['status'];

    public const ?string DATE = 'consulted_at';

    public const array SORT = ['consulted_at', 'desc'];

    public const array REFS = [
        'patient_uuid' => ['patient_id', Patient::class, true],
        'staff_uuid' => ['staff_id', Staff::class, false],
    ];

    public const array LOADS = ['patient', 'staff'];

    protected function casts(): array
    {
        return ['consulted_at' => 'datetime'];
    }

    public static function rules(?ClinicModel $existing): array
    {
        $text = ['nullable', 'string', 'max:5000'];

        return [
            'consulted_at' => ['required', 'date'],
            'complaint' => ['required', 'string', 'max:5000'],
            'findings' => $text, 'diagnosis' => $text, 'plan' => $text, 'prescription' => $text,
            'status' => ['required', Rule::in(['open', 'completed'])],
        ];
    }

    public static function prepare(array $data, ?ClinicModel $existing): array
    {
        $data['consulted_at'] = \App\Support\SalonTime::parse((string) $data['consulted_at']);

        return $data;
    }
}
