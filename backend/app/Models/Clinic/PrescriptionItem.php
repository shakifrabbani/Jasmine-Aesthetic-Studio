<?php

declare(strict_types=1);

namespace App\Models\Clinic;

use App\Traits\HasUuid;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * One medicine on a doctor's prescription (a consultation): which, how many and how to take it, and how
 * much the counter has given. `quantity` is in the pack prescribed (`unit_name`, holding
 * `unit_base_quantity` base units: 1 strip of 10); what is due and given is in base units
 * (`base_quantity`, `dispensed_quantity`), so a strip may be given as 10 tablets or the other way round.
 */
class PrescriptionItem extends Model
{
    use HasUuid;

    protected $table = 'clinic_prescription_items';

    protected $guarded = ['id', 'uuid'];

    protected function casts(): array
    {
        return ['quantity' => 'integer', 'unit_base_quantity' => 'integer', 'base_quantity' => 'integer', 'dispensed_quantity' => 'integer'];
    }

    public function consultation(): BelongsTo
    {
        return $this->belongsTo(Consultation::class)->withTrashed();
    }

    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class)->withTrashed();
    }

    /** In base units. */
    public function total(): int
    {
        return $this->base_quantity ?? $this->quantity * max(1, (int) $this->unit_base_quantity);
    }

    /** Still to give, in base units. */
    public function due(): int
    {
        return max(0, $this->total() - $this->dispensed_quantity);
    }

    /** @param Builder<static> $query */
    public function scopeDue(Builder $query): void
    {
        $query->whereRaw('dispensed_quantity < coalesce(base_quantity, quantity)');
    }

    /** As the doctor's form and the patient's file show it. */
    public function toApi(): array
    {
        $unit = $this->product?->units->firstWhere('name', $this->unit_name);

        return [
            'uuid' => $this->uuid,
            'product' => $this->product ? ['uuid' => $this->product->uuid, 'name' => $this->product->name, 'base_unit' => $this->product->base_unit] : null,
            'name' => $this->name,
            'quantity' => $this->quantity,
            'unit_name' => $this->unit_name,
            'unit_uuid' => $unit?->uuid,
            'unit_base_quantity' => $this->unit_base_quantity,
            'base_quantity' => $this->total(),
            'dosage' => $this->dosage,
            'dispensed_quantity' => $this->dispensed_quantity,
        ];
    }

    /** As the till shows a medicine still to be given: no diagnosis, only what to dispense. */
    public function toCounter(): array
    {
        $product = $this->product;
        $consultation = $this->consultation;
        $due = $this->due();
        // Given in the pack prescribed while whole packs are due and it is still sold; else in base units.
        $unit = $product && $this->unit_name && $this->unit_base_quantity > 1 ? $product->units->first(fn (ProductUnit $u) => $u->name === $this->unit_name && $u->price !== null) : null;
        $inPacks = $unit && $due % $unit->base_quantity === 0;

        return [
            'uuid' => $this->uuid,
            'name' => $this->name,
            'dosage' => $this->dosage,
            'quantity' => $this->quantity,
            'unit_name' => $this->unit_name ?? $product?->base_unit,
            'dispensed_quantity' => $this->dispensed_quantity,
            'base_quantity' => $this->total(),
            // What to put on the bill: `due` of `give_unit` (a pack's uuid, or null for the base unit).
            'due' => $inPacks ? intdiv($due, $unit->base_quantity) : $due,
            'due_base' => $due,
            'give_unit' => $inPacks ? ['uuid' => $unit->uuid, 'name' => $unit->name, 'base_quantity' => $unit->base_quantity, 'price' => $unit->price] : null,
            'prescribed_at' => $consultation?->consulted_at?->toIso8601String(),
            'doctor' => $consultation?->staff?->name,
            // Null when it isn't the clinic's own (bought elsewhere) or no longer sold.
            'product' => $product && $product->status === 'active' && ! $product->trashed() ? [
                'uuid' => $product->uuid, 'name' => $product->name, 'price' => $product->price, 'base_unit' => $product->base_unit,
                'stock_quantity' => $product->sellableQuantity(), 'is_expired' => $product->isExpired(),
                'requires_prescription' => $product->requires_prescription,
            ] : null,
        ];
    }
}
