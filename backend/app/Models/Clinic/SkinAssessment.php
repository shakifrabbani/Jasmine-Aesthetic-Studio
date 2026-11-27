<?php

declare(strict_types=1);

namespace App\Models\Clinic;

use Illuminate\Validation\Rule;

class SkinAssessment extends ClinicModel
{
    protected $table = 'clinic_skin_assessments';

    public const string MODULE = 'assessments';

    public const string LABEL = 'Skin assessment';

    public const array SEARCH = ['concerns'];

    public const bool SEARCH_PATIENT = true;

    public const array FILTERS = ['skin_type'];

    public const ?string DATE = 'assessed_at';

    public const array SORT = ['assessed_at', 'desc'];

    public const array REFS = [
        'patient_uuid' => ['patient_id', Patient::class, true],
        'staff_uuid' => ['staff_id', Staff::class, false],
    ];

    public const array LOADS = ['patient', 'staff'];

    public const array SCORES = ['hydration', 'oiliness', 'acne', 'pigmentation', 'wrinkles', 'sensitivity'];

    protected function casts(): array
    {
        return ['assessed_at' => 'datetime'] + array_fill_keys(self::SCORES, 'integer');
    }

    public static function rules(?ClinicModel $existing): array
    {
        return [
            'assessed_at' => ['required', 'date'],
            'skin_type' => ['nullable', Rule::in(['normal', 'dry', 'oily', 'combination', 'sensitive'])],
            'fitzpatrick' => ['nullable', Rule::in(['I', 'II', 'III', 'IV', 'V', 'VI'])],
            'concerns' => ['nullable', 'string', 'max:3000'],
            'recommendations' => ['nullable', 'string', 'max:5000'],
        ] + array_fill_keys(self::SCORES, ['nullable', 'integer', 'min:0', 'max:10']);
    }

    public static function prepare(array $data, ?ClinicModel $existing): array
    {
        $data['assessed_at'] = \App\Support\SalonTime::parse((string) $data['assessed_at']);

        return $data;
    }
}
