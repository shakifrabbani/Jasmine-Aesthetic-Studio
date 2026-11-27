<?php

declare(strict_types=1);

namespace App\Models\Clinic;

use Illuminate\Validation\Rule;

/** A before / after photo. Kept on the private disk and streamed only to clinical staff. */
class Photo extends ClinicModel
{
    protected $table = 'clinic_photos';

    public const string MODULE = 'photos';

    public const string LABEL = 'Photo';

    public const array SEARCH = ['notes'];

    public const bool SEARCH_PATIENT = true;

    public const array FILTERS = ['stage'];

    public const ?string DATE = 'taken_on';

    public const array SORT = ['taken_on', 'desc'];

    public const array REFS = [
        'patient_uuid' => ['patient_id', Patient::class, true],
        'treatment_uuid' => ['treatment_id', Treatment::class, false],
    ];

    public const array LOADS = ['patient', 'treatment'];

    public const array UPLOADS = ['image' => ['image_path', 'local', 'clinic-photos']];

    protected function casts(): array
    {
        return ['taken_on' => 'date:Y-m-d', 'consent' => 'boolean'];
    }

    public static function rules(?ClinicModel $existing): array
    {
        return [
            'stage' => ['required', Rule::in(['before', 'after'])],
            'taken_on' => ['required', 'date', 'before:tomorrow'],
            // No photo is stored without the patient's recorded consent.
            'consent' => ['accepted'],
            'notes' => ['nullable', 'string', 'max:1000'],
        ];
    }
}
