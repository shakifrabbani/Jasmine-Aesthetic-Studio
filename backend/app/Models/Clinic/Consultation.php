<?php

declare(strict_types=1);

namespace App\Models\Clinic;

use App\Models\User;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/**
 * A doctor's consultation. Its prescription is free text (`prescription`) and
 * a list of medicines (`medicines`, PrescriptionItem): those from the clinic's
 * pharmacy are dispensed and billed at the till, which counts what was given.
 */
class Consultation extends ClinicModel
{
    protected $table = 'clinic_consultations';

    public const string MODULE = 'consultations';

    public const string LABEL = 'Consultation';

    public const array SEARCH = ['complaint', 'diagnosis'];

    public const bool SEARCH_PATIENT = true;

    public const array FILTERS = ['status'];

    public const ?string DATE = 'consulted_at';

    public const array SORT = ['consulted_at', 'desc'];

    public const array REFS = [
        'patient_uuid' => ['patient_id', Patient::class, true],
        'staff_uuid' => ['staff_id', Staff::class, false],
    ];

    public const array LOADS = ['patient', 'staff'];

    public const array WITH = ['medicines.product.units'];

    public const array EXTRA = ['medicines'];

    protected function casts(): array
    {
        return ['consulted_at' => 'datetime'];
    }

    public static function rules(?ClinicModel $existing): array
    {
        $text = ['nullable', 'string', 'max:5000'];

        return [
            'consulted_at' => ['required', 'date'],
            'complaint' => ['required', 'string', 'max:5000'],
            'findings' => $text, 'diagnosis' => $text, 'plan' => $text, 'prescription' => $text,
            'status' => ['required', Rule::in(['open', 'completed'])],
            // The medicines, each the clinic's own (product_uuid) or written by name.
            'medicines' => ['nullable', 'array', 'max:30'],
            'medicines.*.uuid' => ['nullable', 'uuid'],
            'medicines.*.product_uuid' => ['nullable', 'uuid'],
            // The pack prescribed (a strip, a box…); quantity is in it. None: the base unit.
            'medicines.*.unit_uuid' => ['nullable', 'uuid'],
            'medicines.*.name' => ['nullable', 'string', 'max:255'],
            'medicines.*.quantity' => ['required', 'integer', 'min:1', 'max:999'],
            'medicines.*.dosage' => ['nullable', 'string', 'max:255'],
        ];
    }

    public static function prepare(array $data, ?ClinicModel $existing): array
    {
        $data['consulted_at'] = \App\Support\SalonTime::parse((string) $data['consulted_at']);

        return $data;
    }

    public function medicines(): HasMany
    {
        return $this->hasMany(PrescriptionItem::class)->orderBy('id');
    }

    /**
     * Writes the medicines list as sent: rows with a uuid are updated, new ones
     * added, missing ones removed. What the counter has already given stays:
     * such a medicine can't be removed, swapped, or cut below what was given.
     */
    public function saveExtra(array $extra, ?User $user): void
    {
        // A consultation moved to another patient takes its medicines along.
        $this->medicines()->update(['patient_id' => $this->patient_id]);
        if (! array_key_exists('medicines', $extra)) {
            return;
        }

        $existing = $this->medicines()->lockForUpdate()->get()->keyBy('uuid');
        $kept = [];
        foreach ($extra['medicines'] ?? [] as $i => $row) {
            $product = null;
            if (! empty($row['product_uuid'])) {
                $product = Product::query()->where('uuid', $row['product_uuid'])->first()
                    ?? throw ValidationException::withMessages(["medicines.{$i}.product_uuid" => ['This medicine is no longer in the pharmacy.']]);
            }
            $name = $product?->name ?? trim((string) ($row['name'] ?? ''));
            if ($name === '') {
                throw ValidationException::withMessages(["medicines.{$i}.name" => ['Choose a medicine from the pharmacy or write its name.']]);
            }

            $unit = null;
            if ($product && ! empty($row['unit_uuid'])) {
                $unit = $product->units()->where('uuid', $row['unit_uuid'])->first()
                    ?? throw ValidationException::withMessages(["medicines.{$i}.unit_uuid" => ['That pack is not one of this medicine\'s.']]);
            }
            $per = $unit?->base_quantity ?? 1;

            $item = ! empty($row['uuid']) ? $existing->get($row['uuid']) : null;
            $quantity = (int) $row['quantity'];
            if ($item && $item->dispensed_quantity > 0) {
                if ($item->product_id !== $product?->id) {
                    throw ValidationException::withMessages(["medicines.{$i}.product_uuid" => ["\"{$item->name}\" has already been given, so it can't be changed to another medicine."]]);
                }
                if ($quantity * $per < $item->dispensed_quantity) {
                    throw ValidationException::withMessages(["medicines.{$i}.quantity" => ["{$item->dispensed_quantity} ".($product?->base_unit ?? 'unit')."(s) of \"{$item->name}\" have already been given."]]);
                }
            }

            $values = [
                'patient_id' => $this->patient_id, 'product_id' => $product?->id, 'name' => $name, 'quantity' => $quantity,
                'unit_name' => $unit?->name ?? $product?->base_unit, 'unit_base_quantity' => $per, 'base_quantity' => $quantity * $per,
                'dosage' => ($row['dosage'] ?? null) ?: null,
            ];
            if ($item) {
                $item->update($values);
            } else {
                $item = $this->medicines()->create($values);
            }
            $kept[] = $item->id;
        }

        foreach ($existing as $item) {
            if (in_array($item->id, $kept, true)) {
                continue;
            }
            if ($item->dispensed_quantity > 0) {
                throw ValidationException::withMessages(['medicines' => ["\"{$item->name}\" has already been given, so it stays on the prescription."]]);
            }
            $item->delete();
        }
        $this->unsetRelation('medicines');
    }

    public function toApi(?User $user): array
    {
        return parent::toApi($user) + ['medicines' => $this->medicines->map(fn (PrescriptionItem $item) => $item->toApi())->all()];
    }
}
