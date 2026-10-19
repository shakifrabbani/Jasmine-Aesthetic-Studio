<?php

declare(strict_types=1);

namespace App\Rules;

use App\Support\Phone;
use Closure;
use Illuminate\Contracts\Validation\ValidationRule;

/** A client's real phone number — the rules are config pos.phone (see App\Support\Phone). */
class ClientPhone implements ValidationRule
{
    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        if (! is_string($value) || ($problem = Phone::problem($value)) !== null) {
            $fail($problem ?? 'Enter the client\'s phone number.');
        }
    }
}
