<?php

declare(strict_types=1);

namespace App\Http\Requests\Appointment;

use App\Enums\PaymentStatus;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class RecordPaymentRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'payment_status' => ['required', Rule::in(PaymentStatus::values())],
            'payment_method' => ['nullable', 'string', 'in:cash,card,online'],
        ];
    }
}
