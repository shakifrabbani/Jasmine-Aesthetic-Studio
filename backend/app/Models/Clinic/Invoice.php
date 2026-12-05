<?php

declare(strict_types=1);

namespace App\Models\Clinic;

use App\Models\User;

/** A clinic bill. Written only by ClinicBilling; read through the generic list. */
class Invoice extends ClinicModel
{
    protected $table = 'clinic_invoices';

    public const string MODULE = 'billing';

    public const string LABEL = 'Invoice';

    public const array SEARCH = ['number'];

    public const bool SEARCH_PATIENT = true;

    public const array FILTERS = ['status'];

    public const ?string DATE = 'issued_at';

    public const array SORT = ['issued_at', 'desc'];

    public const array LOADS = ['patient'];

    protected function casts(): array
    {
        return ['subtotal' => 'decimal:2', 'discount' => 'decimal:2', 'tax' => 'decimal:2', 'total' => 'decimal:2', 'returned_amount' => 'decimal:2', 'paid_amount' => 'decimal:2', 'issued_at' => 'datetime'];
    }

    public static function rules(?ClinicModel $existing): array
    {
        return [];
    }

    public function items(): \Illuminate\Database\Eloquent\Relations\HasMany
    {
        return $this->hasMany(InvoiceItem::class);
    }

    public function payments(): \Illuminate\Database\Eloquent\Relations\HasMany
    {
        return $this->hasMany(Payment::class);
    }

    public function label(): string
    {
        return (string) $this->number;
    }

    public function toApi(?User $user): array
    {
        $data = parent::toApi($user) + [
            // What is still owed: the total, less what was returned, less what was paid.
            'remaining' => $this->status === 'void' ? '0.00' : number_format(max(0, (float) $this->total - (float) $this->returned_amount - (float) $this->paid_amount), 2, '.', ''),
        ];
        if ($this->relationLoaded('items')) {
            $data['items'] = $this->items->map(fn (InvoiceItem $i) => $i->only(['id', 'kind', 'description', 'quantity', 'unit_name', 'unit_base_quantity', 'base_quantity', 'unit_price', 'amount', 'tax_amount', 'returned_quantity']))->all();
        }
        if ($this->relationLoaded('payments')) {
            $data['payments'] = $this->payments->map(fn (Payment $p) => $p->toApi($user))->all();
        }

        return $data;
    }
}
