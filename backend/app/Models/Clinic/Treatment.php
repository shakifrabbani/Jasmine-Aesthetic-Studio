<?php

declare(strict_types=1);

namespace App\Models\Clinic;

use App\Support\Pricing;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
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

    public const array REFS = ['category_uuid' => ['category_id', Category::class, false]];

    public const array LOADS = ['menuCategory'];

    protected function casts(): array
    {
        return [
            'price' => 'decimal:2', 'max_price' => 'decimal:2', 'price_options' => 'array', 'price_to_confirm' => 'boolean',
            'duration_minutes' => 'integer', 'show_on_website' => 'boolean', 'is_featured' => 'boolean', 'display_order' => 'integer',
        ];
    }

    public static function rules(?ClinicModel $existing): array
    {
        return [
            'name' => ['required', 'string', 'max:255', Rule::unique('clinic_treatments', 'name')->ignore($existing?->id)->whereNull('deleted_at')],
            'category' => ['nullable', 'string', 'max:80'],
            'description' => ['nullable', 'string', 'max:5000'],
            // Required, except for options (the lowest is taken) and on-request pricing (none).
            'price' => ['required_unless:price_type,options,on_request', 'nullable', 'numeric', 'min:0', 'max:9999999'],
            ...Pricing::rules(9999999),
            'is_featured' => ['sometimes', 'boolean'],
            'duration_minutes' => ['required', 'integer', 'min:5', 'max:600'],
            'show_on_website' => ['boolean'],
            'status' => ['required', Rule::in(['active', 'inactive'])],
            'display_order' => ['nullable', 'integer', 'min:0', 'max:9999'],
        ];
    }

    public static function input(array $input): array
    {
        return Pricing::prepareInput($input);
    }

    public static function prepare(array $data, ?ClinicModel $existing): array
    {
        $data['display_order'] = (int) ($data['display_order'] ?? $existing?->display_order ?? 0);
        // The category's name is kept on the treatment too: the website and old bills read it.
        if (array_key_exists('category_id', $data)) {
            $data['category'] = $data['category_id'] ? Category::query()->whereKey($data['category_id'])->value('name') : null;
        }
        $data['price'] ??= $existing?->price ?? 0;

        return $data;
    }

    /** Pricing fields always agree with the price type, however the treatment is saved (App\Support\Pricing). */
    protected static function booted(): void
    {
        static::saving(function (Treatment $treatment): void {
            foreach (Pricing::normalize($treatment->only(['price_type', 'price', 'max_price', 'price_options'])) as $key => $value) {
                $treatment->setAttribute($key, $value);
            }
        });
    }

    /** Named apart from the `category` column (the name), which a relation of the same name would shadow. */
    public function menuCategory(): BelongsTo
    {
        return $this->belongsTo(Category::class, 'category_id')->withTrashed();
    }

    /** @return array<string, mixed> the pricing fields, as the billing screen and the website read them */
    public function pricing(): array
    {
        return [
            'price_type' => $this->price_type ?? 'fixed',
            'max_price' => $this->max_price,
            'price_options' => $this->price_options ?? [],
            'price_note' => $this->price_note,
        ];
    }

    public function summary(): array
    {
        return ['category' => $this->category, 'price' => $this->price, 'duration_minutes' => $this->duration_minutes, ...$this->pricing()];
    }
}
