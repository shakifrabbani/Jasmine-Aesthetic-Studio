<?php

declare(strict_types=1);

namespace App\Models\Clinic;

use Illuminate\Validation\Rule;

class Package extends ClinicModel
{
    protected $table = 'clinic_packages';

    public const string MODULE = 'packages';

    public const string LABEL = 'Package';

    public const array SEARCH = ['name'];

    public const array FILTERS = ['status'];

    public const array SORT = ['name', 'asc'];

    public const array REFS = ['treatment_uuid' => ['treatment_id', Treatment::class, false]];

    public const array LOADS = ['treatment'];

    protected function casts(): array
    {
        return ['price' => 'decimal:2', 'sessions_count' => 'integer', 'validity_days' => 'integer', 'show_on_website' => 'boolean'];
    }

    public static function rules(?ClinicModel $existing): array
    {
        return [
            'name' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string', 'max:3000'],
            'sessions_count' => ['required', 'integer', 'min:1', 'max:200'],
            'validity_days' => ['required', 'integer', 'min:1', 'max:3650'],
            'price' => ['required', 'numeric', 'min:0', 'max:9999999'],
            'show_on_website' => ['boolean'],
            'status' => ['required', Rule::in(['active', 'inactive'])],
        ];
    }
}
