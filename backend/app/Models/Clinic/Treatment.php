<?php

declare(strict_types=1);

namespace App\Models\Clinic;

use Illuminate\Validation\Rule;

class Treatment extends ClinicModel
{
    protected $table = 'clinic_treatments';

    public const string MODULE = 'treatments';

    public const string LABEL = 'Treatment';

    public const array SEARCH = ['name', 'category'];

    public const array FILTERS = ['category', 'status'];

    public const array SORT = ['display_order', 'asc'];

    public const array UPLOADS = ['image' => ['image_path', 'public', 'clinic/treatments']];

    protected function casts(): array
    {
        return ['price' => 'decimal:2', 'duration_minutes' => 'integer', 'show_on_website' => 'boolean', 'display_order' => 'integer'];
    }

    public static function rules(?ClinicModel $existing): array
    {
        return [
            'name' => ['required', 'string', 'max:255', Rule::unique('clinic_treatments', 'name')->ignore($existing?->id)->whereNull('deleted_at')],
            'category' => ['nullable', 'string', 'max:80'],
            'description' => ['nullable', 'string', 'max:5000'],
            'price' => ['required', 'numeric', 'min:0', 'max:9999999'],
            'duration_minutes' => ['required', 'integer', 'min:5', 'max:600'],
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
        return ['price' => $this->price, 'duration_minutes' => $this->duration_minutes];
    }
}
