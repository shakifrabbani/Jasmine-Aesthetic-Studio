<?php

declare(strict_types=1);

namespace App\Rules;

use App\Models\Category;
use App\Models\Service;
use Closure;
use Illuminate\Contracts\Validation\ValidationRule;

/** A service's category: one from Catalogue → Categories (or Deals & Packages, for a deal). */
class MenuCategory implements ValidationRule
{
    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        if (! is_string($value) || ($value !== Service::DEALS_CATEGORY && Category::findByName($value) === null)) {
            $fail('Choose a category from Catalogue → Categories (add it there first if it is new).');
        }
    }
}
