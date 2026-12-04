<?php

declare(strict_types=1);

namespace App\Services;

use App\Support\Pricing;

use App\Models\Clinic\Invoice;
use App\Models\Clinic\InvoiceItem;
use App\Models\Clinic\Package;
use App\Models\Clinic\Patient;
use App\Models\Clinic\PatientPackage;
use App\Models\Clinic\Payment;
use App\Models\Clinic\PrescriptionItem;
use App\Models\Clinic\Product;
use App\Models\Clinic\Treatment;
use App\Models\User;
use App\Support\ClinicLog;
use Illuminate\Database\UniqueConstraintViolationException;
use App\Support\DatabaseConflicts;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * The clinic's bills. Every figure is worked out here from the clinic's own
 * price list, in whole paisa — a total is never taken from the browser.
 */
final class ClinicBilling
{
    public const array METHODS = ['cash', 'card', 'bank_transfer', 'online'];

    /** @param array<string, mixed> $data validated by InvoiceController */
    public function create(array $data, ?Patient $patient, User $user): Invoice
    {
        $key = $data['idempotency_key'];
        // A retried request (slow network, double tap) returns the first bill.
        if ($existing = Invoice::query()->where('idempotency_key', $key)->first()) {
            return $this->full($existing);
        }

        try {
            // Two tills billing at once can meet in the database: the bill is one transaction, so it is
            // written again on a fresh snapshot — unless the first try already made it (QA 2026-12-04).
            return DatabaseConflicts::retry(function () use ($data, $patient, $user, $key): Invoice {
                if ($existing = Invoice::query()->where('idempotency_key', $key)->first()) {
                    return $this->full($existing);
                }

                return DB::transaction(fn (): Invoice => $this->write($data, $patient, $user));
            });
        } catch (UniqueConstraintViolationException $e) {
            $existing = Invoice::query()->where('idempotency_key', $key)->first() ?? throw $e;

            return $this->full($existing);
        }
    }

    private function write(array $data, ?Patient $patient, User $user): Invoice
    {
        $invoice = Invoice::query()->create([
            'idempotency_key' => $data['idempotency_key'],
            'patient_id' => $patient?->id,
            'issued_at' => now(),
            'notes' => $data['notes'] ?? null,
            'created_by' => $user->id,
        ]);
        $invoice->forceFill(['number' => sprintf('SC-%s-%05d', now()->format('Y'), $invoice->id)])->save();

        $subtotal = 0;
        foreach ($data['items'] as $index => $line) {
            $subtotal += $this->addLine($invoice, $line, $index, $patient, $user, (bool) ($data['prescription_confirmed'] ?? false));
        }

        $discount = $this->paisa($data['discount'] ?? 0);
        if ($discount > $subtotal) {
            throw ValidationException::withMessages(['discount' => ['The discount is more than the bill.']]);
        }

        $total = $subtotal - $discount;
        $invoice->forceFill([
            'subtotal' => $this->rupees($subtotal), 'discount' => $this->rupees($discount), 'total' => $this->rupees($total),
            'status' => $total === 0 ? 'paid' : 'unpaid',
        ])->save();

        if ($this->paisa($data['paid_amount'] ?? 0) > 0) {
            $this->take($invoice, $data['paid_amount'], $data['method'], $data['reference'] ?? null, $user);
        }

        ClinicLog::audit($user, 'created', 'billing', "Invoice {$invoice->number} generated", $invoice);

        return $this->full($invoice);
    }

    /** Adds one line and returns its amount in paisa. */
    private function addLine(Invoice $invoice, array $line, int $index, ?Patient $patient, User $user, bool $prescriptionConfirmed): int
    {
        $quantity = (int) $line['quantity'];
        $fail = fn (string $message) => throw ValidationException::withMessages(["items.{$index}" => [$message]]);

        $item = new InvoiceItem(['kind' => $line['kind'], 'quantity' => $quantity]);
        $item->invoice_id = $invoice->id;

        switch ($line['kind']) {
            case 'treatment':
                $treatment = Treatment::query()->where('uuid', $line['uuid'] ?? '')->where('status', 'active')->first() ?? $fail('This treatment is not available.');
                try {
                    $unit = Pricing::chargeFor([...$treatment->pricing(), 'price' => $treatment->price], $line['option'] ?? null, $line['unit_price'] ?? null);
                } catch (\InvalidArgumentException $e) {
                    $fail($treatment->name.': '.$e->getMessage());
                }
                $option = ($treatment->price_type === 'options') ? ' ('.$line['option'].')' : '';
                $item->fill(['treatment_id' => $treatment->id, 'description' => $treatment->name.$option, 'unit_price' => $unit]);
                break;

            case 'product':
                $product = Product::query()->where('uuid', $line['uuid'] ?? '')->where('status', 'active')->lockForUpdate()->first() ?? $fail('This product is not available.');
                if ($product->isExpired()) {
                    $fail("\"{$product->name}\" has expired and can't be sold.");
                }
                // Given against the doctor's prescription in the system: that is the prescription seen.
                $prescribed = $this->prescribed($line, $index, $product, $quantity, $patient);
                if ($product->requires_prescription && ! $prescriptionConfirmed && ! $prescribed) {
                    throw ValidationException::withMessages(['prescription_confirmed' => ["\"{$product->name}\" needs a prescription. Confirm you have seen it."]]);
                }
                // unit_cost: what one cost the clinic at the time, for the medicine accounts.
                $item->fill(['product_id' => $product->id, 'prescription_item_id' => $prescribed?->id, 'description' => $product->name, 'unit_price' => $product->price, 'unit_cost' => $product->cost_price]);
                $product->move(-$quantity, 'sale', $user, $invoice->number, $invoice->id);
                $prescribed?->increment('dispensed_quantity', $quantity);
                break;

            case 'package':
                if ($patient === null) {
                    throw ValidationException::withMessages(['patient_uuid' => ['Choose the patient this package is for.']]);
                }
                $package = Package::query()->where('uuid', $line['uuid'] ?? '')->where('status', 'active')->first() ?? $fail('This package is not available.');
                $item->fill(['package_id' => $package->id, 'description' => $package->name, 'unit_price' => $package->price]);
                for ($i = 0; $i < $quantity; $i++) {
                    PatientPackage::query()->create([
                        'patient_id' => $patient->id, 'package_id' => $package->id, 'invoice_id' => $invoice->id, 'name' => $package->name,
                        'sessions_total' => $package->sessions_count, 'price' => $package->price, 'purchased_on' => today(),
                        'expires_on' => today()->addDays($package->validity_days), 'status' => 'active',
                    ]);
                }
                break;

            default: // consultation, other: no price list, so the price is typed
                $item->fill(['description' => $line['description'], 'unit_price' => $this->rupees($this->paisa($line['unit_price']))]);
        }

        $amount = $this->paisa($item->unit_price) * $quantity;
        $item->amount = $this->rupees($amount);
        $item->save();

        return $amount;
    }

    /**
     * The prescription line a medicine is given against, if the till sent one:
     * it must be this patient's, for this medicine, with that many still to give.
     */
    private function prescribed(array $line, int $index, Product $product, int $quantity, ?Patient $patient): ?PrescriptionItem
    {
        if (empty($line['prescription_item_uuid'])) {
            return null;
        }
        $fail = fn (string $message) => throw ValidationException::withMessages(["items.{$index}" => [$message]]);
        $prescribed = PrescriptionItem::query()->where('uuid', $line['prescription_item_uuid'])->whereHas('consultation')->lockForUpdate()->first()
            ?? $fail("\"{$product->name}\": this prescription no longer exists.");
        if ($patient === null || $prescribed->patient_id !== $patient->id) {
            $fail("\"{$product->name}\" was prescribed to another patient.");
        }
        if ($prescribed->product_id !== $product->id) {
            $fail("\"{$product->name}\" is not the medicine on this prescription.");
        }
        if ($quantity > $prescribed->due()) {
            $fail("Only {$prescribed->due()} of \"{$product->name}\" are left to give on this prescription.");
        }

        return $prescribed;
    }

    public function pay(Invoice $invoice, array $data, User $user): Invoice
    {
        return DatabaseConflicts::retry(fn (): Invoice => DB::transaction(function () use ($invoice, $data, $user): Invoice {
            $locked = Invoice::query()->lockForUpdate()->findOrFail($invoice->id);
            $this->take($locked, $data['amount'], $data['method'], $data['reference'] ?? null, $user);
            ClinicLog::audit($user, 'payment', 'billing', "Payment received (PKR {$this->rupees($this->paisa($data['amount']))}) on {$locked->number}", $locked);

            return $this->full($locked);
        }));
    }

    private function take(Invoice $invoice, mixed $amount, string $method, ?string $reference, User $user): void
    {
        $paisa = $this->paisa($amount);
        $due = $this->paisa($invoice->total) - $this->paisa($invoice->paid_amount);

        if ($invoice->status === 'void') {
            throw ValidationException::withMessages(['amount' => ['This invoice was cancelled.']]);
        }
        if ($paisa <= 0 || $paisa > $due) {
            throw ValidationException::withMessages(['amount' => ['The payment must be between 1 paisa and the amount due (PKR '.$this->rupees($due).').']]);
        }

        Payment::query()->create([
            'invoice_id' => $invoice->id, 'kind' => 'payment', 'amount' => $this->rupees($paisa), 'method' => $method,
            'reference' => $reference, 'paid_at' => now(), 'received_by' => $user->id,
        ]);
        $invoice->forceFill([
            'paid_amount' => $this->rupees($this->paisa($invoice->paid_amount) + $paisa),
            'status' => $paisa === $due ? 'paid' : 'partial',
        ])->save();
    }

    /** Cancels a bill: stock goes back, unused packages are cancelled, money taken is recorded as refunded. */
    public function void(Invoice $invoice, string $reason, User $user): Invoice
    {
        return DatabaseConflicts::retry(fn (): Invoice => DB::transaction(function () use ($invoice, $reason, $user): Invoice {
            $locked = Invoice::query()->lockForUpdate()->findOrFail($invoice->id);
            if ($locked->status === 'void') {
                throw ValidationException::withMessages(['invoice' => ['This invoice is already cancelled.']]);
            }

            foreach (PatientPackage::query()->where('invoice_id', $locked->id)->lockForUpdate()->get() as $package) {
                if ($package->sessionsUsed() > 0) {
                    throw ValidationException::withMessages(['invoice' => ["Sessions from \"{$package->name}\" have already been used, so this invoice can't be cancelled."]]);
                }
                $package->update(['status' => 'cancelled']);
            }

            foreach ($locked->items()->where('kind', 'product')->whereNotNull('product_id')->get() as $item) {
                Product::withTrashed()->lockForUpdate()->find($item->product_id)?->move($item->quantity, 'return', $user, "Cancelled {$locked->number}", $locked->id);
                // A medicine given against a prescription is due again.
                if ($item->prescription_item_id && ($prescribed = PrescriptionItem::query()->lockForUpdate()->find($item->prescription_item_id))) {
                    $prescribed->forceFill(['dispensed_quantity' => max(0, $prescribed->dispensed_quantity - $item->quantity)])->save();
                }
            }

            if ($this->paisa($locked->paid_amount) > 0) {
                foreach ($locked->payments()->where('kind', 'payment')->get() as $payment) {
                    Payment::query()->create([
                        'invoice_id' => $locked->id, 'kind' => 'refund', 'amount' => $payment->amount, 'method' => $payment->method,
                        'reference' => $reason, 'paid_at' => now(), 'received_by' => $user->id,
                    ]);
                }
            }

            $locked->forceFill(['status' => 'void', 'void_reason' => $reason, 'paid_amount' => 0])->save();
            ClinicLog::audit($user, 'voided', 'billing', "Invoice {$locked->number} cancelled", $locked);

            return $this->full($locked);
        }));
    }

    public function full(Invoice $invoice): Invoice
    {
        return $invoice->refresh()->load(['items', 'payments', 'patient']);
    }

    private function paisa(mixed $rupees): int
    {
        return (int) round(((float) $rupees) * 100);
    }

    private function rupees(int $paisa): string
    {
        return number_format($paisa / 100, 2, '.', '');
    }
}
