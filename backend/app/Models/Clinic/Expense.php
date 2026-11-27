<?php

declare(strict_types=1);

namespace App\Models\Clinic;

use Illuminate\Validation\Rule;

class Expense extends ClinicModel
{
    protected $table = 'clinic_expenses';

    public const string MODULE = 'expenses';

    public const string LABEL = 'Expense';

    public const array SEARCH = ['title', 'category'];

    public const array FILTERS = ['category', 'method'];

    public const ?string DATE = 'spent_on';

    public const array SORT = ['spent_on', 'desc'];

    protected function casts(): array
    {
        return ['amount' => 'decimal:2', 'spent_on' => 'date:Y-m-d'];
    }

    public static function rules(?ClinicModel $existing): array
    {
        return [
            'title' => ['required', 'string', 'max:255'],
            'category' => ['nullable', 'string', 'max:60'],
            'amount' => ['required', 'numeric', 'min:0.01', 'max:99999999'],
            'spent_on' => ['required', 'date', 'before:tomorrow'],
            'method' => ['required', Rule::in(['cash', 'card', 'bank_transfer', 'online'])],
            'notes' => ['nullable', 'string', 'max:1000'],
        ];
    }
}
