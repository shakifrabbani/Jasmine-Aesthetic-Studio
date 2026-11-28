<?php

declare(strict_types=1);

namespace App\Http\Requests\Service;

use App\Enums\ServiceGender;
use App\Enums\ServiceStatus;
use App\Rules\MenuCategory;
use App\Support\Pricing;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreServiceRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /**
     * A multipart form has no way to send a literal `null` — an empty field
     * arrives as `""`. Left as-is, `""` would fail the `numeric` rule on
     * discount_price instead of being treated as "not provided", and would
     * get stored as an empty string rather than NULL for the text fields.
     */
    protected function prepareForValidation(): void
    {
        $this->replace(Pricing::prepareInput($this->all()));
        $this->merge([
            'slug' => $this->slug === '' ? null : $this->slug,
            'gender' => $this->gender === '' ? null : $this->gender,
            'description' => $this->description === '' ? null : $this->description,
            'discount_price' => $this->discount_price === '' ? null : $this->discount_price,
            'duration_minutes' => $this->duration_minutes === '' ? null : $this->duration_minutes,
            'meta_title' => $this->meta_title === '' ? null : $this->meta_title,
            'meta_description' => $this->meta_description === '' ? null : $this->meta_description,
        ]);
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:255'],
            // Blank is fine — ServiceCatalogService generates one from the
            // name. Provided, it must already look like a slug: lowercase
            // words joined by single hyphens, no leading/trailing hyphen.
            'slug' => ['nullable', 'string', 'max:255', 'regex:/^[a-z0-9]+(-[a-z0-9]+)*$/', Rule::unique('services', 'slug')],
            'category' => ['required', 'string', 'max:255', new MenuCategory],
            'gender' => ['nullable', Rule::in(ServiceGender::values())],
            'description' => ['nullable', 'string'],
            // Required, except for options (the lowest is taken) and on-request pricing (none).
            'price' => ['required_unless:price_type,options,on_request', 'nullable', 'numeric', 'min:0', 'max:99999.99'],
            'discount_price' => ['nullable', 'numeric', 'min:0', 'lt:price', 'prohibited_unless:price_type,fixed,null'],
            // Not every deal/package has a fixed length — left blank, the
            // booking engine falls back to Service::DEFAULT_DURATION_MINUTES
            // (see Service::durationForScheduling()) rather than requiring
            // one here.
            'duration_minutes' => ['nullable', 'integer', 'min:1', 'max:1440'],
            'is_featured' => ['sometimes', 'boolean'],
            'display_order' => ['nullable', 'integer', 'min:0', 'max:65535'],
            ...Pricing::rules(99999.99),
            'status' => ['required', Rule::in(ServiceStatus::values())],
            'meta_title' => ['nullable', 'string', 'max:255'],
            'meta_description' => ['nullable', 'string', 'max:500'],
            'image' => ['nullable', 'image', 'max:5120'],
            // Super Admin only: add to one branch's menu instead of the salon
            // menu. A Branch Admin's items always go on their own branch's.
            'branch_uuid' => ['nullable', 'uuid', 'exists:branches,uuid'],
        ];
    }
}
