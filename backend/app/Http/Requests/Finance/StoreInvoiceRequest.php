<?php

declare(strict_types=1);

namespace App\Http\Requests\Finance;

use Illuminate\Foundation\Http\FormRequest;

class StoreInvoiceRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        $this->merge([
            'branch_uuid' => $this->branch_uuid === '' ? null : $this->branch_uuid,
            'booking_uuid' => $this->booking_uuid === '' ? null : $this->booking_uuid,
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

            return $item;
        }, $items);
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'branch_uuid' => ['nullable', 'uuid', 'exists:branches,uuid'],
            'customer_uuid' => ['required', 'uuid', 'exists:customers,uuid'],
            'booking_uuid' => ['nullable', 'uuid', 'exists:bookings,uuid'],
            'issue_date' => ['required', 'date'],
            'due_date' => ['nullable', 'date', 'after_or_equal:issue_date'],
            // Only a coupon (at the till) discounts a bill — never a typed amount.
            'discount_amount' => ['prohibited'],
            'tax_rate' => ['nullable', 'numeric', 'min:0', 'max:100'],
            'notes' => ['nullable', 'string', 'max:2000'],

            'items' => ['required', 'array', 'min:1'],
            'items.*.service_uuid' => ['nullable', 'uuid', 'exists:services,uuid'],
            // Products are sold at the till (they take stock off a branch's shelf), not on a bill raised here.
            'items.*.product_uuid' => ['prohibited'],
            'items.*.description' => ['required', 'string', 'max:255'],
            'items.*.quantity' => ['required', 'integer', 'min:1'],
            'items.*.unit_price' => ['required', 'numeric', 'min:0'],
        ];
    }
}
