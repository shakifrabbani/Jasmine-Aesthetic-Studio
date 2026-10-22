<?php

declare(strict_types=1);

namespace App\Http\Requests\Finance;

use Illuminate\Foundation\Http\FormRequest;

class UpdateInvoiceRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        $this->merge([
            'due_date' => $this->due_date === '' ? null : $this->due_date,
            'notes' => $this->notes === '' ? null : $this->notes,
            'items' => $this->normalizeItems($this->items),
        ]);
    }

    /**
     * The form sends an empty string for an unpicked service; turn it into a
     * real null so the nullable+uuid rule below doesn't trip over it.
     */
    private function normalizeItems(mixed $items): mixed
    {
        if (! is_array($items)) {
            return $items;
        }

        return array_map(function ($item) {
            if (is_array($item) && ($item['service_uuid'] ?? null) === '') {
                $item['service_uuid'] = null;
            }
            if (is_array($item) && ($item['product_uuid'] ?? null) === '') {
                $item['product_uuid'] = null;
            }

            return $item;
        }, $items);
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'issue_date' => ['required', 'date'],
            'due_date' => ['nullable', 'date', 'after_or_equal:issue_date'],
            // Only a coupon (at the till) discounts a bill — never a typed amount.
            'discount_amount' => ['prohibited'],
            'tax_rate' => ['nullable', 'numeric', 'min:0', 'max:100'],
            'notes' => ['nullable', 'string', 'max:2000'],

            // The lines the admin can edit. Product lines of a till bill stay as
            // sold and are not edited here (the form may echo them back with
            // their product_uuid; InvoiceService drops those). A bill left with
            // no line at all is refused there.
            'items' => ['present', 'array'],
            'items.*.service_uuid' => ['nullable', 'uuid', 'exists:services,uuid'],
            'items.*.product_uuid' => ['nullable', 'uuid'],
            'items.*.description' => ['required', 'string', 'max:255'],
            'items.*.quantity' => ['required', 'integer', 'min:1'],
            'items.*.unit_price' => ['required', 'numeric', 'min:0'],
        ];
    }
}
