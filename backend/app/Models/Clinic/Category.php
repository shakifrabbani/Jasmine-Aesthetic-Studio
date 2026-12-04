<?php

declare(strict_types=1);

namespace App\Models\Clinic;

use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/** A group of the clinic's treatments (Laser, Facials…), in the order the website lists them, with the picture the till shows on its tile. */
class Category extends ClinicModel
{
    protected $table = 'clinic_categories';

    public const string MODULE = 'treatments';

    public const string LABEL = 'Category';

    public const array SEARCH = ['name'];

    public const array FILTERS = ['status'];

    public const array SORT = ['display_order', 'asc'];

    public const array UPLOADS = ['image' => ['image_path', 'public', 'clinic/categories']];

    protected function casts(): array
    {
        return ['display_order' => 'integer'];
    }

    public static function rules(?ClinicModel $existing): array
    {
        return [
            'name' => ['required', 'string', 'max:120', Rule::unique('clinic_categories', 'name')->ignore($existing?->id)->whereNull('deleted_at')],
            'description' => ['nullable', 'string', 'max:1000'],
            'display_order' => ['nullable', 'integer', 'min:0', 'max:9999'],
            'status' => ['required', Rule::in(['active', 'inactive'])],
        ];
    }

    public static function prepare(array $data, ?ClinicModel $existing): array
    {
        $data['display_order'] = (int) ($data['display_order'] ?? $existing?->display_order ?? 0);

        return $data;
    }

    /** A renamed category renames itself on its treatments too (they keep the name for the website and old bills). */
    public function afterSave(bool $created, ?\App\Models\User $user): void
    {
        if (! $created && $this->wasChanged('name')) {
            $this->treatments()->update(['category' => $this->name]);
        }
    }

    public function beforeDelete(): void
    {
        if ($count = $this->treatments()->count()) {
            throw ValidationException::withMessages(['category' => ["{$count} treatment".($count === 1 ? ' is' : 's are')." in this category. Move them to another one first."]]);
        }
    }

    public function treatments(): HasMany
    {
        return $this->hasMany(Treatment::class, 'category_id');
    }

    public function summary(): array
    {
        // image_url: the till's category tiles read it from the picker list (lookup).
        return ['display_order' => $this->display_order, 'image_url' => $this->image_path ? Storage::disk('public')->url($this->image_path) : null];
    }
}
