<?php

declare(strict_types=1);

namespace App\Models\Clinic;

use Illuminate\Validation\Rule;

/** A doctor, therapist or other member of the clinic team. */
class Staff extends ClinicModel
{
    protected $table = 'clinic_staff';

    public const string MODULE = 'staff';

    public const string LABEL = 'Team member';

    public const array SEARCH = ['name', 'title', 'phone', 'email'];

    public const array FILTERS = ['kind', 'status'];

    public const array SORT = ['display_order', 'asc'];

    public const array UPLOADS = ['image' => ['image_path', 'public', 'clinic/staff']];

    protected function casts(): array
    {
        return ['show_on_website' => 'boolean', 'display_order' => 'integer'];
    }

    public static function rules(?ClinicModel $existing): array
    {
        return [
            'name' => ['required', 'string', 'max:255'],
            'kind' => ['required', Rule::in(['doctor', 'therapist', 'receptionist', 'pharmacist', 'other'])],
            'title' => ['nullable', 'string', 'max:255'],
            'phone' => ['nullable', 'string', 'max:40'],
            'email' => ['nullable', 'email', 'max:255'],
            'bio' => ['nullable', 'string', 'max:3000'],
            'show_on_website' => ['boolean'],
            'status' => ['required', Rule::in(['active', 'inactive'])],
            'display_order' => ['nullable', 'integer', 'min:0', 'max:9999'],
        ];
    }

    public static function prepare(array $data, ?ClinicModel $existing): array
    {
        $data['display_order'] = (int) ($data['display_order'] ?? $existing?->display_order ?? 0);

        return $data;
    }

    public function summary(): array
    {
        return ['title' => $this->title];
    }
}
