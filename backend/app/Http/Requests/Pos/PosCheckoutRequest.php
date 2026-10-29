<?php

declare(strict_types=1);

namespace App\Http\Requests\Pos;

use App\Enums\PaymentMethod;
use App\Rules\ClientPhone;
use Illuminate\Contracts\Validation\Validator;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * A sale rung up at the till (PosService::checkout()). Every bill names its
 * client (name + phone) and who served them, and is made only of menu
 * items — services and deals, and products with a quantity — at this
 * branch's prices. Only an item in the open-price category may carry a
 * price of its own (checked in the service, which knows the menu).
 */
class PosCheckoutRequest extends FormRequest
{
    /** The largest amount a money column (decimal 10,2) holds. */
    public const float MAX_AMOUNT = 99999999.99;

    /** The most units of one product a single line may carry. */
    public const int MAX_QUANTITY = 999;

    /**
     * The most services and deals one bill may carry, counting each time the
     * same one is repeated (a service done twice is two entries, each its own
     * appointment). The till stops a line at 20; this is the server's backstop.
     */
    public const int MAX_SERVICES = 100;

    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        $nullIfBlank = fn (string $key) => $this->input($key) === '' ? null : $this->input($key);

        $this->merge([
            'name' => $nullIfBlank('name'),
            'phone' => $nullIfBlank('phone'),
            'email' => $nullIfBlank('email'),
            'notes' => $nullIfBlank('notes'),
            'staff_uuid' => $nullIfBlank('staff_uuid'),
            'payment_method' => $nullIfBlank('payment_method'),
            'payment_reference' => $nullIfBlank('payment_reference'),
            'coupon_code' => $nullIfBlank('coupon_code'),
            'amount_paid' => $nullIfBlank('amount_paid'),
            'offline_recorded_at' => $nullIfBlank('offline_recorded_at'),
        ]);
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        $offline = $this->filled('offline_recorded_at');

        return [
            'name' => ['required', 'string', 'max:255'],
            'phone' => ['required', 'string', 'max:32', new ClientPhone],
            'email' => ['nullable', 'email', 'max:255'],
            'notes' => ['nullable', 'string', 'max:1000'],
            // Who did the work — printed on the bill and credited in staff
            // reports. Must be active on this branch's team (checked by the
            // branch-scoped lookup in PosService).
            'staff_uuid' => ['required', 'uuid'],
            // When the service happened; defaults to "now". No after:now —
            // a sale can be entered right after the service finishes.
            'scheduled_at' => ['nullable', 'date'],
            // A bill needs at least one service, deal or product (see withValidator()).
            // The same service may appear more than once — each entry is one
            // more of it, with its own appointment and bill line.
            'service_uuids' => ['nullable', 'array', 'max:'.self::MAX_SERVICES],
            'service_uuids.*' => ['uuid', 'exists:services,uuid'],
            // Per-line price, positionally aligned with service_uuids; null =
            // the menu price. Accepted only for open-price items.
            'service_prices' => ['nullable', 'array'],
            'service_prices.*' => ['nullable', 'numeric', 'gt:0', 'max:'.self::MAX_AMOUNT],
            // Products sold on the bill, each with how many. A product is
            // charged at this branch's price: the till may send the price it
            // showed (`unit_price`) so a change in between is caught — online
            // that is refused, offline it is kept as charged and flagged.
            'products' => ['nullable', 'array', 'max:50'],
            'products.*.uuid' => ['required', 'uuid', 'distinct'],
            'products.*.quantity' => ['required', 'integer', 'min:1', 'max:'.self::MAX_QUANTITY],
            'products.*.unit_price' => ['nullable', 'numeric', 'gt:0', 'max:'.self::MAX_AMOUNT],
            // Free-text lines were taken off the till: a bill is menu items only.
            'custom_items' => ['prohibited'],
            // A bill is discounted only by a coupon an admin created — the
            // till can't type in a discount of its own.
            'discount_amount' => ['prohibited'],
            'discount_percent' => ['prohibited'],
            // Coupons need the server (usage limits, per-client limits): never offline.
            'coupon_code' => ['nullable', 'string', 'max:50', 'prohibits:offline_recorded_at'],
            // Offline, only cash: a card or transfer can't be confirmed without a connection.
            'payment_method' => ['nullable', Rule::in($offline ? [PaymentMethod::Cash->value] : PaymentMethod::values())],
            // The counter session (Day Open) this sale belongs to.
            'cash_session_uuid' => ['nullable', 'uuid'],
            // Paid now; the rest is collected later. Default: the whole bill.
            'amount_paid' => ['nullable', 'numeric', 'min:0', 'max:'.self::MAX_AMOUNT],
            // A sale the till rang up while offline: when it happened.
            'offline_recorded_at' => ['nullable', 'date'],
            'payment_reference' => ['nullable', 'string', 'max:255'],
            // One key per sale from the till: repeating it (a retry after a
            // lost reply) returns the bill already issued, not a second one.
            'idempotency_key' => ['nullable', 'uuid'],
        ];
    }

    /** A bill must carry something to sell: a service, a deal or a product. */
    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator): void {
            if (empty($this->input('service_uuids')) && empty($this->input('products'))) {
                $validator->errors()->add('service_uuids', 'Add at least one service, deal or product to the bill.');
            }
        });
    }

    /** @return array<string, string> */
    public function messages(): array
    {
        return [
            'name.required' => 'Enter the client\'s name.',
            'phone.required' => 'Enter the client\'s phone number.',
            'staff_uuid.required' => 'Choose who served the client.',
            'staff_uuid.uuid' => 'Choose who served the client from the list.',
            'service_uuids.max' => 'A bill can hold at most '.self::MAX_SERVICES.' services — split it into two bills.',
            'service_prices.*.gt' => 'A price must be more than zero.',
            'products.*.quantity.min' => 'A product needs a quantity of at least 1.',
            'products.*.quantity.max' => 'That is more units of one product than a bill can hold.',
            'products.*.uuid.distinct' => 'A product appears twice on the bill — raise its quantity instead.',
            'products.*.unit_price.gt' => 'A price must be more than zero.',
            'custom_items.prohibited' => 'Items can\'t be added by hand at the till — add them to the menu in the admin panel.',
            'discount_amount.prohibited' => 'Discounts are given only with a coupon — ask your admin to create one.',
            'discount_percent.prohibited' => 'Discounts are given only with a coupon — ask your admin to create one.',
            'coupon_code.prohibits' => 'Coupons can only be used while the till is online.',
            'payment_method.in' => 'Only cash can be taken while the till is offline.',
        ];
    }
}
