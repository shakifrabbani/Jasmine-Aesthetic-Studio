<?php

declare(strict_types=1);

namespace App\Rules;

use App\Models\Customer;
use App\Support\Phone;
use Closure;
use Illuminate\Contracts\Validation\ValidationRule;

/** No other client already has this number, however either is formatted (customers.phone_normalized is unique). */
class UniqueClientPhone implements ValidationRule
{
    public function __construct(private readonly ?string $exceptUuid = null) {}

    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        $key = is_string($value) ? Phone::normalize($value) : null;
        if ($key === null) {
            return;
        }

        $owner = Customer::query()
            ->where('phone_normalized', $key)
            ->when($this->exceptUuid, fn ($query) => $query->where('uuid', '!=', $this->exceptUuid))
            ->value('name');

        if ($owner !== null) {
            $fail("This number already belongs to {$owner}.");
        }
    }
}
