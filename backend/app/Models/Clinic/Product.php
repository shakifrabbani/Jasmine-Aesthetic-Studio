<?php

declare(strict_types=1);

namespace App\Models\Clinic;

use App\Models\User;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/** A retail product or a pharmacy item. Stock only moves through recorded movements. */
class Product extends ClinicModel
{
    protected $table = 'clinic_products';

    public const string MODULE = 'products';

    public const string LABEL = 'Product';

    public const array SEARCH = ['name', 'sku', 'category'];

    public const array FILTERS = ['type', 'status'];

    public const array SORT = ['name', 'asc'];

    protected function casts(): array
    {
        return [
            'price' => 'decimal:2', 'cost_price' => 'decimal:2', 'stock_quantity' => 'integer', 'low_stock_threshold' => 'integer',
            'expires_on' => 'date:Y-m-d', 'requires_prescription' => 'boolean',
        ];
    }

    public static function rules(?ClinicModel $existing): array
    {
        return [
            'type' => ['required', Rule::in(['product', 'pharmacy'])],
            'name' => ['required', 'string', 'max:255'],
            'sku' => ['nullable', 'string', 'max:60', Rule::unique('clinic_products', 'sku')->ignore($existing?->id)->whereNull('deleted_at')],
            'category' => ['nullable', 'string', 'max:80'],
            'price' => ['required', 'numeric', 'min:0', 'max:9999999'],
            'cost_price' => ['nullable', 'numeric', 'min:0', 'max:9999999'],
            'low_stock_threshold' => ['required', 'integer', 'min:0', 'max:99999'],
            'expires_on' => ['nullable', 'date'],
            'requires_prescription' => ['boolean'],
            'status' => ['required', Rule::in(['active', 'inactive'])],
        ] + ($existing ? [] : ['opening_stock' => ['nullable', 'integer', 'min:0', 'max:999999']]);
    }

    private int $openingStock = 0;

    public static function prepare(array $data, ?ClinicModel $existing): array
    {
        unset($data['stock_quantity']);

        return $data;
    }

    public function setOpeningStock(int $quantity): void
    {
        $this->openingStock = $quantity;
    }

    public function afterSave(bool $created, ?User $user): void
    {
        if ($created && $this->openingStock > 0) {
            $this->move($this->openingStock, 'restock', $user, 'Opening stock', null, $this->cost_price !== null ? (float) $this->cost_price : null);
        }
    }

    /**
     * The only way stock changes. Call inside a transaction, with the row locked.
     * $unitCost: what one cost on a restock (a purchase), kept with the movement.
     */
    public function move(int $change, string $type, ?User $user, ?string $note = null, ?int $invoiceId = null, ?float $unitCost = null): void
    {
        $balance = $this->stock_quantity + $change;
        if ($balance < 0) {
            throw ValidationException::withMessages(['stock' => ["Only {$this->stock_quantity} of \"{$this->name}\" in stock."]]);
        }

        $wasLow = $this->isLow();
        $this->forceFill(['stock_quantity' => $balance])->saveQuietly();
        \Illuminate\Support\Facades\DB::table('clinic_stock_movements')->insert([
            'product_id' => $this->id, 'invoice_id' => $invoiceId, 'user_id' => $user?->id, 'type' => $type,
            'change' => $change, 'balance' => $balance, 'unit_cost' => $unitCost, 'note' => $note, 'created_at' => now(), 'updated_at' => now(),
        ]);

        if (! $wasLow && $this->isLow()) {
            \App\Support\ClinicLog::notify('products', 'Low stock: '.$this->name, "{$balance} left");
        }
    }

    public function isLow(): bool
    {
        return $this->stock_quantity <= $this->low_stock_threshold;
    }

    public function isExpired(): bool
    {
        return $this->expires_on !== null && $this->expires_on->lt(today());
    }

    /** Days before expiry when a medicine is flagged, to be sold or returned first. */
    public const int EXPIRY_WARNING_DAYS = 30;

    public function expiresSoon(): bool
    {
        return $this->expires_on !== null && ! $this->isExpired() && $this->expires_on->lte(today()->addDays(self::EXPIRY_WARNING_DAYS));
    }

    public function toApi(?User $user): array
    {
        $data = parent::toApi($user) + ['is_low' => $this->isLow(), 'is_expired' => $this->isExpired(), 'expires_soon' => $this->expiresSoon()];
        if (! \App\Support\ClinicAccess::can($user, 'products', 'manage')) {
            unset($data['cost_price']);
        }

        return $data;
    }
}
