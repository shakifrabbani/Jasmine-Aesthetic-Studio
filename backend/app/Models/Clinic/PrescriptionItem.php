<?php

declare(strict_types=1);

namespace App\Models\Clinic;

use App\Traits\HasUuid;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * One medicine on a doctor's prescription (a consultation): which, how many and
 * how to take it, and how many the counter has dispensed so far. Written with
 * the consultation; dispensed by billing it at the till (ClinicBilling).
 */
class PrescriptionItem extends Model
{
    use HasUuid;

    protected $table = 'clinic_prescription_items';

    protected $guarded = ['id', 'uuid'];

    protected function casts(): array
    {
        return ['quantity' => 'integer', 'dispensed_quantity' => 'integer'];
    }

    public function consultation(): BelongsTo
    {
        return $this->belongsTo(Consultation::class)->withTrashed();
    }

    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class)->withTrashed();
    }

    public function due(): int
    {
        return max(0, $this->quantity - $this->dispensed_quantity);
    }

    /** @param Builder<static> $query */
    public function scopeDue(Builder $query): void
    {
        $query->whereColumn('dispensed_quantity', '<', 'quantity');
    }

    /** As the doctor's form and the patient's file show it. */
    public function toApi(): array
    {
        return [
            'uuid' => $this->uuid,
            'product' => $this->product ? ['uuid' => $this->product->uuid, 'name' => $this->product->name] : null,
            'name' => $this->name,
            'quantity' => $this->quantity,
            'dosage' => $this->dosage,
            'dispensed_quantity' => $this->dispensed_quantity,
        ];
    }

    /** As the till shows a medicine still to be given: no diagnosis, only what to dispense. */
    public function toCounter(): array
    {
        $product = $this->product;
        $consultation = $this->consultation;

        return [
            'uuid' => $this->uuid,
            'name' => $this->name,
            'dosage' => $this->dosage,
            'quantity' => $this->quantity,
            'dispensed_quantity' => $this->dispensed_quantity,
            'due' => $this->due(),
            'prescribed_at' => $consultation?->consulted_at?->toIso8601String(),
            'doctor' => $consultation?->staff?->name,
            // Null when it isn't the clinic's own (bought elsewhere) or no longer sold.
            'product' => $product && $product->status === 'active' && ! $product->trashed() ? [
                'uuid' => $product->uuid, 'name' => $product->name, 'price' => $product->price,
                'stock_quantity' => $product->stock_quantity, 'is_expired' => $product->isExpired(),
                'requires_prescription' => $product->requires_prescription,
            ] : null,
        ];
    }
}
