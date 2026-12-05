<?php

declare(strict_types=1);

namespace App\Models\Clinic;

use App\Models\User;
use App\Support\ClinicAccess;
use App\Support\ClinicLog;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/**
 * A retail product or a pharmacy item.
 *
 * Stock is kept in base units (tablet, ml, tube…) and lives in batches (Batch), each with its own expiry:
 * `stock_quantity` is always the sum of the batches. It changes only through move(), which records a
 * movement per batch: stock going out is taken first-expiry-first-out and never from an expired batch.
 * `price` and `cost_price` are per base unit; the packs it is also sold in (strip, box…) are its units.
 * `expires_on` is worked out from the batches: the next expiry among good stock.
 */
class Product extends ClinicModel
{
    protected $table = 'clinic_products';

    public const string MODULE = 'products';

    public const string LABEL = 'Product';

    public const array SEARCH = ['name', 'generic_name', 'brand', 'sku', 'barcode', 'category'];

    public const array FILTERS = ['type', 'status'];

    public const array SORT = ['name', 'asc'];

    public const array WITH = ['units', 'stockBatches'];

    /** Saved by the product itself after it is written: its packs, and the opening stock on a new one. */
    public const array EXTRA = ['units', 'opening_stock', 'opening_batch_number', 'expires_on'];

    /** Days before expiry when a medicine is flagged, to be sold or returned first. */
    public const int EXPIRY_WARNING_DAYS = 30;

    public const array DOSAGE_FORMS = ['tablet', 'capsule', 'syrup', 'suspension', 'drops', 'cream', 'ointment', 'gel', 'lotion', 'injection', 'sachet', 'powder', 'spray', 'soap', 'other'];

    protected function casts(): array
    {
        return [
            'price' => 'decimal:2', 'cost_price' => 'decimal:2', 'mrp' => 'decimal:2', 'min_price' => 'decimal:2', 'tax_percent' => 'decimal:2',
            'stock_quantity' => 'integer', 'low_stock_threshold' => 'integer', 'expires_on' => 'date:Y-m-d',
            'requires_prescription' => 'boolean', 'needs_packaging_review' => 'boolean',
        ];
    }

    public static function rules(?ClinicModel $existing): array
    {
        $money = ['nullable', 'numeric', 'min:0', 'max:9999999'];

        return [
            'type' => ['required', Rule::in(['product', 'pharmacy'])],
            'name' => ['required', 'string', 'max:255'],
            'generic_name' => ['nullable', 'string', 'max:255'],
            'brand' => ['nullable', 'string', 'max:120'],
            'manufacturer' => ['nullable', 'string', 'max:120'],
            'strength' => ['nullable', 'string', 'max:60'],
            'dosage_form' => ['nullable', Rule::in(self::DOSAGE_FORMS)],
            'sku' => ['nullable', 'string', 'max:60', Rule::unique('clinic_products', 'sku')->ignore($existing?->id)->whereNull('deleted_at')],
            'barcode' => ['nullable', 'string', 'max:64', Rule::unique('clinic_products', 'barcode')->ignore($existing?->id)->whereNull('deleted_at')],
            'category' => ['nullable', 'string', 'max:80'],
            'description' => ['nullable', 'string', 'max:3000'],
            'base_unit' => ['nullable', 'string', 'max:30'],
            'price' => ['required', 'numeric', 'min:0', 'max:9999999'],
            'cost_price' => $money,
            'mrp' => $money,
            'min_price' => $money,
            'tax_percent' => ['nullable', 'numeric', 'min:0', 'max:100'],
            'low_stock_threshold' => ['required', 'integer', 'min:0', 'max:99999'],
            'requires_prescription' => ['boolean'],
            'status' => ['required', Rule::in(['active', 'inactive'])],
            // Its packs: name, base units in one, selling price (null = bought in it only), cost price.
            'units' => ['nullable', 'array', 'max:6'],
            'units.*.uuid' => ['nullable', 'uuid'],
            'units.*.name' => ['required', 'string', 'max:40'],
            'units.*.base_quantity' => ['required', 'integer', 'min:2', 'max:100000'],
            'units.*.price' => $money,
            'units.*.cost_price' => $money,
            'units.*.is_purchase_unit' => ['boolean'],
        ] + ($existing ? [] : [
            'opening_stock' => ['nullable', 'integer', 'min:0', 'max:999999'],
            'opening_batch_number' => ['nullable', 'string', 'max:60'],
            'expires_on' => ['nullable', 'date'],
        ]);
    }

    private ?int $openingStock = null;

    /**
     * A product created straight with stock (a seeder, an import), not through the form: that stock is
     * its opening batch, recorded as any other, so the batches always add up to the stock.
     */
    protected static function booted(): void
    {
        static::created(function (self $product): void {
            $quantity = (int) $product->stock_quantity;
            if ($quantity <= 0 || $product->batches()->exists()) {
                return;
            }
            $expires = $product->getAttributes()['expires_on'] ?? null;
            $product->stock_quantity = 0;
            $product->move($quantity, 'opening', null, 'Opening stock', null, $product->cost_price !== null ? (float) $product->cost_price : null, null, ['batch_number' => 'OPENING', 'expires_on' => $expires]);
        });
    }

    public static function prepare(array $data, ?ClinicModel $existing): array
    {
        unset($data['stock_quantity'], $data['expires_on']);
        $data['base_unit'] = trim((string) ($data['base_unit'] ?? $existing?->base_unit ?? '')) ?: 'unit';
        $data['tax_percent'] = $data['tax_percent'] ?? $existing?->tax_percent ?? 0;

        if (isset($data['mrp']) && $data['mrp'] !== null && (float) $data['price'] > (float) $data['mrp']) {
            throw ValidationException::withMessages(['price' => ['The selling price is above the MRP ('.$data['mrp'].').']]);
        }
        if (isset($data['min_price']) && $data['min_price'] !== null && (float) $data['price'] < (float) $data['min_price']) {
            throw ValidationException::withMessages(['price' => ['The selling price is below the minimum price ('.$data['min_price'].').']]);
        }

        // The same medicine twice by accident: the same name and strength (and form).
        $twin = self::query()->where('name', $data['name'])->where('type', $data['type'])
            ->where(fn ($q) => isset($data['strength']) && $data['strength'] !== null ? $q->where('strength', $data['strength']) : $q->whereNull('strength'))
            ->when($existing, fn ($q) => $q->whereKeyNot($existing->id))->exists();
        if ($twin) {
            throw ValidationException::withMessages(['name' => ['"'.$data['name'].'"'.(isset($data['strength']) && $data['strength'] ? ' '.$data['strength'] : '').' is already on the list.']]);
        }

        return $data;
    }

    /** Kept for callers that set the opening stock before saving (the generic controller sends it in EXTRA now). */
    public function setOpeningStock(int $quantity): void
    {
        $this->openingStock = $quantity;
    }

    public function saveExtra(array $extra, ?User $user): void
    {
        if (array_key_exists('units', $extra)) {
            $this->syncUnits($extra['units'] ?? [], $user);
        }
        $opening = (int) ($extra['opening_stock'] ?? $this->openingStock ?? 0);
        if ($this->wasRecentlyCreated && $opening > 0) {
            $this->move($opening, 'opening', $user, 'Opening stock', null, $this->cost_price !== null ? (float) $this->cost_price : null, null, [
                'batch_number' => trim((string) ($extra['opening_batch_number'] ?? '')) ?: 'OPENING', 'expires_on' => $extra['expires_on'] ?? null,
            ]);
        }
    }

    public function units(): HasMany
    {
        return $this->hasMany(ProductUnit::class)->orderBy('base_quantity');
    }

    public function batches(): HasMany
    {
        return $this->hasMany(Batch::class);
    }

    /** The batches that still hold stock, first expiry first. */
    public function stockBatches(): HasMany
    {
        return $this->hasMany(Batch::class)->where('quantity', '>', 0)->fefo();
    }

    /**
     * Writes its packs as sent: with a uuid updated, new ones added, missing ones removed (soft: old bills
     * keep their own copy of the pack). A price or cost change is kept in the price history.
     */
    private function syncUnits(array $rows, ?User $user): void
    {
        $names = array_map(fn ($r) => mb_strtolower(trim($r['name'])), $rows);
        if (count($names) !== count(array_unique($names)) || in_array(mb_strtolower($this->base_unit), $names, true)) {
            throw ValidationException::withMessages(['units' => ['Each pack needs its own name, other than the base unit ('.$this->base_unit.').']]);
        }
        $sizes = array_map(fn ($r) => (int) $r['base_quantity'], $rows);
        if (count($sizes) !== count(array_unique($sizes))) {
            throw ValidationException::withMessages(['units' => ['Two packs hold the same number of '.$this->base_unit.'s.']]);
        }

        $existing = $this->units()->get()->keyBy('uuid');
        $kept = [];
        foreach ($rows as $i => $row) {
            $unit = ! empty($row['uuid']) ? $existing->get($row['uuid']) : null;
            $values = [
                'name' => trim($row['name']), 'base_quantity' => (int) $row['base_quantity'], 'price' => $row['price'] ?? null,
                'cost_price' => $row['cost_price'] ?? null, 'is_purchase_unit' => (bool) ($row['is_purchase_unit'] ?? false), 'sort_order' => $i,
            ];
            if (isset($values['price']) && $this->mrp !== null && (float) $values['price'] > (float) $this->mrp * (int) $row['base_quantity']) {
                throw ValidationException::withMessages(["units.{$i}.price" => ["{$values['name']}: the price is above the MRP for {$row['base_quantity']} ".$this->base_unit.'s.']]);
            }
            if ($unit) {
                if ((string) $unit->price !== (string) ($values['price'] === null ? null : number_format((float) $values['price'], 2, '.', '')) || (string) $unit->cost_price !== (string) ($values['cost_price'] === null ? null : number_format((float) $values['cost_price'], 2, '.', ''))) {
                    $this->priceHistory($unit->name, $unit->base_quantity, $unit->price, $values['price'], $unit->cost_price, $values['cost_price'], $user);
                }
                $unit->update($values);
            } else {
                $unit = $this->units()->create($values);
            }
            $kept[] = $unit->id;
        }
        $this->units()->whereNotIn('id', $kept)->get()->each->delete();
        if ($rows !== [] && $this->needs_packaging_review) {
            $this->forceFill(['needs_packaging_review' => false])->saveQuietly();
        }
        $this->unsetRelation('units');
    }

    /** The base unit's price and cost changes are kept too. */
    public function afterSave(bool $created, ?User $user): void
    {
        if (! $created && ($this->wasChanged('price') || $this->wasChanged('cost_price'))) {
            $this->priceHistory($this->base_unit, 1, $this->getOriginal('price'), $this->price, $this->getOriginal('cost_price'), $this->cost_price, $user);
        }
    }

    private function priceHistory(string $unit, int $baseQuantity, mixed $oldPrice, mixed $newPrice, mixed $oldCost, mixed $newCost, ?User $user): void
    {
        DB::table('clinic_product_price_history')->insert([
            'product_id' => $this->id, 'unit_name' => $unit, 'base_quantity' => $baseQuantity, 'old_price' => $oldPrice, 'new_price' => $newPrice,
            'old_cost' => $oldCost, 'new_cost' => $newCost, 'user_id' => $user?->id, 'changed_at' => now(),
        ]);
    }

    /**
     * The only way stock changes. Call inside a transaction, with this product's row locked.
     *
     * Going out (change < 0): from $batch if given, else first expiry first out over good batches (an
     * "expired" write-off takes expired batches; an adjustment or damage any batch, good ones first),
     * split across batches when one isn't enough. Coming in (change > 0): into $batch, else a new batch
     * ($ref: batch_number, expires_on, manufactured_on, supplier_id). One movement per batch.
     *
     * @param  array{batch_number?: string, expires_on?: ?string, manufactured_on?: ?string, supplier_id?: ?int, reference_type?: string, reference_id?: int}  $ref
     * @return list<array{batch: Batch, quantity: int}> the batches it came from or went to
     */
    public function move(int $change, string $type, ?User $user, ?string $note = null, ?int $invoiceId = null, ?float $unitCost = null, ?Batch $batch = null, array $ref = [], ?string $unitName = null, ?int $unitQuantity = null): array
    {
        if ($change === 0) {
            return [];
        }
        $wasLow = $this->isLow();
        $parts = $change > 0 ? [['batch' => $this->receiveInto($change, $batch, $unitCost, $ref, $type), 'quantity' => $change]] : $this->takeFrom(-$change, $type, $batch);

        foreach ($parts as $part) {
            $delta = $change > 0 ? $part['quantity'] : -$part['quantity'];
            if ($change < 0) {
                $part['batch']->decrement('quantity', $part['quantity']);
            }
            $this->stock_quantity += $delta;
            DB::table('clinic_stock_movements')->insert([
                'product_id' => $this->id, 'batch_id' => $part['batch']->id, 'invoice_id' => $invoiceId, 'user_id' => $user?->id, 'type' => $type,
                'reference_type' => $ref['reference_type'] ?? null, 'reference_id' => $ref['reference_id'] ?? null,
                'change' => $delta, 'unit_name' => $unitName, 'unit_quantity' => $unitQuantity, 'balance' => $this->stock_quantity,
                'unit_cost' => $change > 0 ? $unitCost : null, 'note' => $note, 'created_at' => now(), 'updated_at' => now(),
            ]);
        }
        $this->refreshStock();

        if (! $wasLow && $this->isLow()) {
            ClinicLog::notify('products', 'Low stock: '.$this->name, "{$this->stock_quantity} left");
        }

        return $parts;
    }

    private function receiveInto(int $quantity, ?Batch $batch, ?float $unitCost, array $ref, string $type): Batch
    {
        if ($batch) {
            $batch->increment('quantity', $quantity);

            return $batch;
        }

        return Batch::query()->create([
            'product_id' => $this->id, 'supplier_id' => $ref['supplier_id'] ?? null,
            'batch_number' => $ref['batch_number'] ?? strtoupper($type).'-'.now()->format('Ymd'),
            'manufactured_on' => $ref['manufactured_on'] ?? null, 'expires_on' => $ref['expires_on'] ?? null,
            'received_quantity' => $quantity, 'quantity' => $quantity, 'cost_per_base' => $unitCost ?? ($this->cost_price !== null ? (float) $this->cost_price : null),
        ]);
    }

    /** @return list<array{batch: Batch, quantity: int}> */
    private function takeFrom(int $quantity, string $type, ?Batch $batch): array
    {
        $sale = in_array($type, ['sale', 'dispense'], true);
        if ($batch) {
            $batch = Batch::query()->lockForUpdate()->findOrFail($batch->id);
            if ($batch->product_id !== $this->id) {
                throw ValidationException::withMessages(['batch' => ['That batch is of another item.']]);
            }
            if ($sale && $batch->isExpired()) {
                throw ValidationException::withMessages(['batch' => ["Batch {$batch->batch_number} of \"{$this->name}\" has expired and can't be sold."]]);
            }
            if ($type === 'expired' && ! $batch->isExpired()) {
                throw ValidationException::withMessages(['batch' => ["Batch {$batch->batch_number} hasn't expired."]]);
            }
            if ($batch->quantity < $quantity) {
                throw ValidationException::withMessages(['stock' => ["Only {$batch->quantity} {$this->base_unit}(s) of \"{$this->name}\" in batch {$batch->batch_number}."]]);
            }

            return [['batch' => $batch, 'quantity' => $quantity]];
        }

        $query = Batch::query()->where('product_id', $this->id)->where('quantity', '>', 0)->lockForUpdate();
        $batches = match (true) {
            $sale => $query->valid()->fefo()->get(),
            $type === 'expired' => $query->whereDate('expires_on', '<', today())->fefo()->get(),
            // An adjustment or damage: good stock first expiry first, then expired.
            default => $query->fefo()->get()->sortBy(fn (Batch $b) => $b->isExpired() ? 1 : 0)->values(),
        };

        $available = (int) $batches->sum('quantity');
        if ($available < $quantity) {
            $expired = $sale ? (int) Batch::query()->where('product_id', $this->id)->where('quantity', '>', 0)->whereDate('expires_on', '<', today())->sum('quantity') : 0;
            $message = $sale && $available === 0 && $expired > 0
                ? "\"{$this->name}\" has expired and can't be sold."
                : "Only {$available} {$this->base_unit}(s) of \"{$this->name}\" in stock".($expired > 0 ? " ({$expired} more expired)" : '').'.';
            throw ValidationException::withMessages(['stock' => [$message]]);
        }

        $parts = [];
        foreach ($batches as $b) {
            if ($quantity <= 0) {
                break;
            }
            $take = min($quantity, $b->quantity);
            $parts[] = ['batch' => $b, 'quantity' => $take];
            $quantity -= $take;
        }

        return $parts;
    }

    /** Saves the stock and the next expiry (from the batches) without touching anything else. */
    public function refreshStock(): void
    {
        $next = Batch::query()->where('product_id', $this->id)->where('quantity', '>', 0)->valid()->fefo()->value('expires_on')
            ?? Batch::query()->where('product_id', $this->id)->where('quantity', '>', 0)->fefo()->value('expires_on');
        $this->forceFill(['stock_quantity' => (int) Batch::query()->where('product_id', $this->id)->sum('quantity'), 'expires_on' => $next])->saveQuietly();
        $this->unsetRelation('stockBatches');
    }

    public function isLow(): bool
    {
        return $this->stock_quantity <= $this->low_stock_threshold;
    }

    /** Stock that may be sold: in batches not past their expiry. */
    public function sellableQuantity(): int
    {
        return (int) $this->stockBatches->reject(fn (Batch $b) => $b->isExpired())->sum('quantity');
    }

    /** All of its stock has expired (nothing on the shelf may be sold). */
    public function isExpired(): bool
    {
        return $this->stock_quantity > 0 && $this->sellableQuantity() === 0;
    }

    public function expiresSoon(): bool
    {
        $next = $this->stockBatches->reject(fn (Batch $b) => $b->isExpired())->first()?->expires_on;

        return $next !== null && $next->lte(today()->addDays(self::EXPIRY_WARNING_DAYS));
    }

    public function toApi(?User $user): array
    {
        $withCost = ClinicAccess::can($user, 'products', 'manage');
        $sellable = $this->sellableQuantity();
        $data = parent::toApi($user) + [
            'is_low' => $this->isLow(), 'is_expired' => $this->isExpired(), 'expires_soon' => $this->expiresSoon(),
            'sellable_quantity' => $sellable, 'expired_quantity' => $this->stock_quantity - $sellable,
            'units' => $this->units->map(fn (ProductUnit $u) => $u->toApi($withCost))->values()->all(),
            'batches' => $this->stockBatches->map(fn (Batch $b) => $b->toApi($withCost))->values()->all(),
        ];
        unset($data['stock_batches']);
        if (! $withCost) {
            unset($data['cost_price']);
        }

        return $data;
    }

    /** As the picker lists show it (the till sells from this): stock, packs and expiry. */
    public function summary(): array
    {
        return [];
    }
}
