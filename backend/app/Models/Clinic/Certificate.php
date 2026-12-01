<?php

declare(strict_types=1);

namespace App\Models\Clinic;

/**
 * A certificate or registration the clinic shows on its website (PMDC
 * registration, training, CPD), as a picture with a caption. The clinic
 * admin adds, edits, deletes and orders them (Staff module).
 */
class Certificate extends ClinicModel
{
    protected $table = 'clinic_certificates';

    public const string MODULE = 'staff';

    public const string LABEL = 'Certificate';

    public const array SEARCH = ['title', 'issuer'];

    public const array SORT = ['display_order', 'asc'];

    public const array REFS = ['staff_uuid' => ['staff_id', Staff::class, false]];

    public const array LOADS = ['staff'];

    public const array UPLOADS = ['image' => ['image_path', 'public', 'clinic/certificates']];

    public const array REQUIRED_UPLOADS = ['image'];

    public const bool REORDERABLE = true;

    protected function casts(): array
    {
        return ['show_on_website' => 'boolean', 'display_order' => 'integer'];
    }

    public static function rules(?ClinicModel $existing): array
    {
        return [
            'title' => ['required', 'string', 'max:160'],
            'issuer' => ['nullable', 'string', 'max:160'],
            'issued_year' => ['nullable', 'string', 'max:40'],
            'show_on_website' => ['boolean'],
            'display_order' => ['nullable', 'integer', 'min:0', 'max:9999'],
        ];
    }

    public static function prepare(array $data, ?ClinicModel $existing): array
    {
        // A new certificate goes to the end of the list.
        $data['display_order'] = (int) ($data['display_order'] ?? $existing?->display_order ?? ((int) self::query()->max('display_order') + 1));

        return $data;
    }

    public function label(): string
    {
        return (string) $this->title;
    }

    public function summary(): array
    {
        return ['issuer' => $this->issuer];
    }
}
