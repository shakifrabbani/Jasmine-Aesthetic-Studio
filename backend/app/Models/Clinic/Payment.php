<?php

declare(strict_types=1);

namespace App\Models\Clinic;

class Payment extends ClinicModel
{
    protected $table = 'clinic_payments';

    public const string MODULE = 'billing';

    public const string LABEL = 'Payment';

    public const array SEARCH = ['reference'];

    public const array FILTERS = ['method', 'kind'];

    public const ?string DATE = 'paid_at';

    public const array SORT = ['paid_at', 'desc'];

    public const array LOADS = ['invoice'];

    protected function casts(): array
    {
        return ['amount' => 'decimal:2', 'paid_at' => 'datetime'];
    }

    public static function rules(?ClinicModel $existing): array
    {
        return [];
    }

    public function invoice(): \Illuminate\Database\Eloquent\Relations\BelongsTo
    {
        return $this->belongsTo(Invoice::class)->withTrashed();
    }
}
