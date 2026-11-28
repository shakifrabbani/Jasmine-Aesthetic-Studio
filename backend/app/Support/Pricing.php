<?php

declare(strict_types=1);

namespace App\Support;

use Illuminate\Validation\Rule;

/**
 * How a service (studio) or treatment (clinic) is priced. Both businesses
 * share it, so a price means the same thing on both menus:
 *
 * - fixed:      one price (`price`).
 * - range:      from `price` to `max_price`, e.g. Rs 6,000–9,000.
 * - options:    a price per choice, e.g. by hair length; `price` is the
 *               lowest, so lists and totals that read one number still work.
 * - on_request: no set price (tattoo removal, by size); `price` is 0 and the
 *               note says why.
 *
 * `price_note` is a short line shown with the price ("for 2 sessions"),
 * `price_to_confirm` marks a price the owner still has to check.
 */
final class Pricing
{
    public const array TYPES = ['fixed', 'range', 'options', 'on_request'];

    /**
     * Validation for the pricing fields. `price_options` may arrive as a JSON
     * string (a multipart form) or an array.
     *
     * @return array<string, mixed>
     */
    public static function rules(float $maxPrice, bool $partial = false): array
    {
        $required = $partial ? 'sometimes' : 'nullable';

        return [
            'price_type' => [$required, Rule::in(self::TYPES)],
            'max_price' => ['nullable', 'required_if:price_type,range', 'numeric', 'min:0', "max:{$maxPrice}", 'gt:price'],
            'price_note' => ['nullable', 'string', 'max:255'],
            'price_to_confirm' => ['sometimes', 'boolean'],
            'price_options' => ['nullable', 'required_if:price_type,options', 'array', 'min:1', 'max:12'],
            'price_options.*.name' => ['required', 'string', 'max:60', 'distinct:ignore_case'],
            'price_options.*.price' => ['required', 'numeric', 'min:0', "max:{$maxPrice}"],
        ];
    }

    /** Decodes a JSON `price_options` field and turns blank strings into nulls, before validation. */
    public static function prepareInput(array $input): array
    {
        if (isset($input['price_options']) && is_string($input['price_options'])) {
            $decoded = json_decode($input['price_options'], true);
            $input['price_options'] = $input['price_options'] === '' ? null : (is_array($decoded) ? $decoded : $input['price_options']);
        }
        foreach (['max_price', 'price_note', 'price_type'] as $key) {
            if (($input[$key] ?? null) === '') {
                $input[$key] = null;
            }
        }

        return $input;
    }

    /**
     * Makes a record's pricing consistent with its type: the fields a type does
     * not use are cleared, and `price` is what lists, totals and the till read.
     *
     * @param  array<string, mixed>  $attributes
     * @return array<string, mixed>
     */
    public static function normalize(array $attributes): array
    {
        $type = in_array($attributes['price_type'] ?? null, self::TYPES, true) ? $attributes['price_type'] : 'fixed';
        $attributes['price_type'] = $type;

        $options = collect($attributes['price_options'] ?? [])
            ->filter(fn ($option) => is_array($option) && trim((string) ($option['name'] ?? '')) !== '')
            ->map(fn (array $option) => ['name' => trim((string) $option['name']), 'price' => round((float) ($option['price'] ?? 0), 2)])
            ->values();

        if ($type === 'options' && $options->isNotEmpty()) {
            $attributes['price_options'] = $options->all();
            $attributes['price'] = $options->min('price');
        } else {
            $attributes['price_options'] = null;
        }
        if ($type !== 'range') {
            $attributes['max_price'] = null;
        }
        if ($type === 'on_request') {
            $attributes['price'] = 0;
        }

        return $attributes;
    }

    /**
     * The price a bill charges for a priced item, given what the cashier
     * chose: the option's price, a typed price inside the range, a typed price
     * for an item priced on request, or the fixed price. Never more than the
     * item allows.
     *
     * @param  array{price_type?: ?string, price: mixed, max_price?: mixed, price_options?: ?array}  $item
     *
     * @throws \InvalidArgumentException with a message for the cashier
     */
    public static function chargeFor(array $item, ?string $option, mixed $typed): float
    {
        $price = (float) $item['price'];

        return match ($item['price_type'] ?? 'fixed') {
            'options' => (float) (collect($item['price_options'] ?? [])->first(fn ($o) => strcasecmp((string) $o['name'], (string) $option) === 0)['price']
                ?? throw new \InvalidArgumentException('Choose one of this item\'s prices.')),
            'range' => is_numeric($typed) && (float) $typed >= $price && (float) $typed <= (float) $item['max_price']
                ? round((float) $typed, 2)
                : throw new \InvalidArgumentException(sprintf('Enter a price from %s to %s.', number_format($price), number_format((float) $item['max_price']))),
            'on_request' => is_numeric($typed) && (float) $typed >= 0
                ? round((float) $typed, 2)
                : throw new \InvalidArgumentException('Enter the agreed price.'),
            default => $price,
        };
    }
}
