<?php

declare(strict_types=1);

namespace App\Services;

use App\Models\Clinic\Batch;
use App\Models\Clinic\Invoice;
use App\Models\Clinic\InvoiceItem;
use App\Models\Clinic\InvoiceItemBatch;
use App\Models\Clinic\Payment;
use App\Models\Clinic\PrescriptionItem;
use App\Models\Clinic\Product;
use App\Models\Clinic\Purchase;
use App\Models\Clinic\PurchaseItem;
use App\Models\Clinic\PurchaseReturn;
use App\Models\Clinic\PurchaseReturnItem;
use App\Models\Clinic\SalesReturn;
use App\Models\Clinic\SalesReturnItem;
use App\Models\Clinic\Supplier;
use App\Models\Clinic\SupplierPayment;
use App\Models\User;
use App\Support\ClinicLog;
use App\Support\DatabaseConflicts;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * The pharmacy's stock coming in and going back: purchases received into batches, supplier payments,
 * returns to the supplier, and returns from patients. Each is one transaction (run again when two meet
 * in the database), stock moves only through Product::move(), and money in whole paisa.
 */
final class ClinicPharmacy
{
    public const array METHODS = ['cash', 'card', 'bank_transfer', 'online'];

    /** A conditions a returned item may be in: only resalable stock goes back on the shelf. */
    public const array CONDITIONS = ['resalable', 'opened', 'damaged', 'expired'];

    // ---- Purchases ----

    /**
     * Receives a supplier's invoice: each line, bought in a pack (box of 100…) or by the base unit, becomes
     * a batch of base units (10 boxes × 100 = 1,000 tablets) at what one base unit cost after the line's
     * discount and tax; the item's cost price follows the newest purchase.
     *
     * @param  array{supplier_uuid: string, supplier_invoice_no?: ?string, purchased_on: string, notes?: ?string, idempotency_key?: ?string, paid_amount?: mixed, method?: ?string, reference?: ?string, items: list<array<string, mixed>>}  $data
     */
    public function receive(array $data, User $user): Purchase
    {
        $key = $data['idempotency_key'] ?? null;
        try {
            return DatabaseConflicts::retry(function () use ($data, $user, $key): Purchase {
                if ($key && ($done = Purchase::query()->where('idempotency_key', $key)->first())) {
                    return $this->purchase($done);
                }

                return DB::transaction(fn (): Purchase => $this->writePurchase($data, $user));
            });
        } catch (UniqueConstraintViolationException $e) {
            return $this->purchase(Purchase::query()->where('idempotency_key', $key)->first() ?? throw $e);
        }
    }

    private function writePurchase(array $data, User $user): Purchase
    {
        $supplier = Supplier::query()->where('uuid', $data['supplier_uuid'])->where('status', 'active')->first()
            ?? throw ValidationException::withMessages(['supplier_uuid' => ['Choose an active supplier.']]);
        $purchase = Purchase::query()->create([
            'supplier_id' => $supplier->id, 'supplier_invoice_no' => $data['supplier_invoice_no'] ?? null, 'purchased_on' => $data['purchased_on'],
            'notes' => $data['notes'] ?? null, 'idempotency_key' => $data['idempotency_key'] ?? null, 'created_by' => $user->id,
        ]);
        $purchase->forceFill(['number' => sprintf('PO-%s-%05d', now()->format('Y'), $purchase->id)])->save();

        $gross = $discount = $tax = 0;
        foreach (array_values($data['items']) as $i => $line) {
            $fail = fn (string $m) => throw ValidationException::withMessages(["items.{$i}" => [$m]]);
            $product = Product::query()->where('uuid', $line['product_uuid'])->lockForUpdate()->first() ?? $fail('This item no longer exists.');
            $unit = null;
            if (! empty($line['unit_uuid'])) {
                $unit = $product->units()->where('uuid', $line['unit_uuid'])->first() ?? $fail("\"{$product->name}\": that pack is not one of its packs.");
            }
            $per = $unit?->base_quantity ?? 1;
            $packages = (int) $line['packages'];
            $base = $packages * $per;
            $lineGross = $this->paisa($line['price_per_package']) * $packages;
            $lineDiscount = $this->paisa($line['discount'] ?? 0);
            $lineTax = $this->paisa($line['tax'] ?? 0);
            if ($lineDiscount > $lineGross) {
                $fail("\"{$product->name}\": the discount is more than the line.");
            }
            if ($product->type === 'pharmacy' && empty($line['expires_on'])) {
                $fail("\"{$product->name}\": enter the batch's expiry date.");
            }
            if (! empty($line['expires_on']) && $line['expires_on'] <= $data['purchased_on']) {
                $fail("\"{$product->name}\": the batch has already expired.");
            }
            $amount = $lineGross - $lineDiscount + $lineTax;
            $costPerBase = round($amount / 100 / $base, 4);

            [$part] = $product->move($base, 'purchase', $user, "Purchase {$purchase->number}", null, $costPerBase, null, [
                'batch_number' => trim((string) $line['batch_number']), 'expires_on' => $line['expires_on'] ?? null, 'manufactured_on' => $line['manufactured_on'] ?? null,
                'supplier_id' => $supplier->id, 'reference_type' => 'purchase', 'reference_id' => $purchase->id,
            ], $unit?->name ?? $product->base_unit, $packages);
            PurchaseItem::query()->create([
                'purchase_id' => $purchase->id, 'product_id' => $product->id, 'batch_id' => $part['batch']->id,
                'unit_name' => $unit?->name ?? $product->base_unit, 'unit_base_quantity' => $per, 'packages' => $packages, 'base_quantity' => $base,
                'price_per_package' => $this->rupees($this->paisa($line['price_per_package'])), 'discount' => $this->rupees($lineDiscount), 'tax' => $this->rupees($lineTax),
                'amount' => $this->rupees($amount), 'cost_per_base' => $costPerBase, 'batch_number' => trim((string) $line['batch_number']),
                'manufactured_on' => $line['manufactured_on'] ?? null, 'expires_on' => $line['expires_on'] ?? null,
            ]);
            // The newest purchase sets the cost price (kept in the price history when it changes).
            if ((string) $product->cost_price !== number_format(round($costPerBase, 2), 2, '.', '')) {
                $old = $product->cost_price;
                $product->forceFill(['cost_price' => round($costPerBase, 2)])->saveQuietly();
                DB::table('clinic_product_price_history')->insert([
                    'product_id' => $product->id, 'unit_name' => $product->base_unit, 'base_quantity' => 1, 'old_price' => $product->price, 'new_price' => $product->price,
                    'old_cost' => $old, 'new_cost' => round($costPerBase, 2), 'user_id' => $user->id, 'changed_at' => now(),
                ]);
            }
            $gross += $lineGross;
            $discount += $lineDiscount;
            $tax += $lineTax;
        }

        $total = $gross - $discount + $tax;
        $purchase->forceFill(['subtotal' => $this->rupees($gross), 'discount' => $this->rupees($discount), 'tax' => $this->rupees($tax), 'total' => $this->rupees($total)])->save();
        if ($this->paisa($data['paid_amount'] ?? 0) > 0) {
            $this->payOn($purchase, $data['paid_amount'], $data['method'] ?? 'cash', $data['reference'] ?? null, $data['purchased_on'], $user);
        }
        ClinicLog::audit($user, 'created', 'products', "Purchase {$purchase->number} received from {$supplier->name} (PKR {$this->rupees($total)})", $supplier);

        return $this->purchase($purchase);
    }

    public function pay(Purchase $purchase, array $data, User $user): Purchase
    {
        return DatabaseConflicts::retry(fn (): Purchase => DB::transaction(function () use ($purchase, $data, $user): Purchase {
            $locked = Purchase::query()->lockForUpdate()->findOrFail($purchase->id);
            $this->payOn($locked, $data['amount'], $data['method'], $data['reference'] ?? null, $data['paid_on'] ?? today()->toDateString(), $user);

            return $this->purchase($locked);
        }));
    }

    private function payOn(Purchase $purchase, mixed $amount, string $method, ?string $reference, string $paidOn, User $user): void
    {
        $paisa = $this->paisa($amount);
        $due = $this->paisa($purchase->due());
        if ($paisa <= 0 || $paisa > $due) {
            throw ValidationException::withMessages(['amount' => ['The payment must be between 1 paisa and what is owed on this purchase (PKR '.$this->rupees($due).').']]);
        }
        SupplierPayment::query()->create([
            'supplier_id' => $purchase->supplier_id, 'purchase_id' => $purchase->id, 'amount' => $this->rupees($paisa), 'method' => $method,
            'reference' => $reference, 'paid_on' => $paidOn, 'created_by' => $user->id,
        ]);
        $purchase->forceFill(['paid_amount' => $this->rupees($this->paisa($purchase->paid_amount) + $paisa)])->save();
    }

    /** A payment to the supplier not against one invoice (on account). */
    public function payOnAccount(Supplier $supplier, array $data, User $user): Supplier
    {
        $paisa = $this->paisa($data['amount']);
        if ($paisa <= 0) {
            throw ValidationException::withMessages(['amount' => ['Enter the amount paid.']]);
        }
        SupplierPayment::query()->create([
            'supplier_id' => $supplier->id, 'amount' => $this->rupees($paisa), 'method' => $data['method'], 'reference' => $data['reference'] ?? null,
            'paid_on' => $data['paid_on'] ?? today()->toDateString(), 'created_by' => $user->id,
        ]);
        ClinicLog::audit($user, 'payment', 'products', "Paid {$supplier->name} PKR {$this->rupees($paisa)} on account", $supplier);

        return $supplier->refresh();
    }

    /**
     * Sends stock of a purchase back to the supplier, from the batches it became. Only what is still in
     * a batch can go back; the purchase's value drops by what one base unit cost.
     *
     * @param  list<array{purchase_item_id: int, base_quantity: int}>  $items
     */
    public function returnToSupplier(Purchase $purchase, array $items, string $reason, User $user): Purchase
    {
        return DatabaseConflicts::retry(fn (): Purchase => DB::transaction(function () use ($purchase, $items, $reason, $user): Purchase {
            $locked = Purchase::query()->lockForUpdate()->findOrFail($purchase->id);
            $return = PurchaseReturn::query()->create(['purchase_id' => $locked->id, 'supplier_id' => $locked->supplier_id, 'returned_on' => today(), 'reason' => $reason, 'created_by' => $user->id]);
            $return->forceFill(['number' => sprintf('PR-%s-%05d', now()->format('Y'), $return->id)])->save();
            $total = 0;
            foreach ($items as $i => $row) {
                $fail = fn (string $m) => throw ValidationException::withMessages(["items.{$i}" => [$m]]);
                $line = PurchaseItem::query()->where('purchase_id', $locked->id)->whereKey($row['purchase_item_id'])->lockForUpdate()->first() ?? $fail('That line is not on this purchase.');
                $base = (int) $row['base_quantity'];
                if ($base <= 0 || $base > $line->base_quantity - $line->returned_base_quantity) {
                    $fail('More than was bought (and not yet returned) on this line.');
                }
                $product = Product::query()->lockForUpdate()->findOrFail($line->product_id);
                $batch = $line->batch_id ? Batch::query()->find($line->batch_id) : null;
                if (! $batch || $batch->quantity < $base) {
                    $fail("Only {$batch?->quantity} of this batch is still in stock to send back.");
                }
                $product->move(-$base, 'purchase_return', $user, "Return {$return->number} to supplier", null, null, $batch, ['reference_type' => 'purchase_return', 'reference_id' => $return->id], $product->base_unit, $base);
                $amount = (int) round($base * (float) $line->cost_per_base * 100);
                PurchaseReturnItem::query()->create(['purchase_return_id' => $return->id, 'purchase_item_id' => $line->id, 'batch_id' => $batch->id, 'base_quantity' => $base, 'amount' => $this->rupees($amount)]);
                $line->increment('returned_base_quantity', $base);
                $total += $amount;
            }
            $return->forceFill(['total' => $this->rupees($total)])->save();
            $locked->forceFill(['returned_amount' => $this->rupees($this->paisa($locked->returned_amount) + $total)])->save();
            ClinicLog::audit($user, 'returned', 'products', "Purchase return {$return->number} on {$locked->number} (PKR {$this->rupees($total)}): {$reason}", $locked->supplier);

            return $this->purchase($locked);
        }));
    }

    public function purchase(Purchase $purchase): Purchase
    {
        return $purchase->refresh()->load(['supplier', 'items.product', 'items.batch', 'payments', 'returns']);
    }

    // ---- Returns from patients ----

    /**
     * Items brought back from a bill: some of a line, by its pack. Each comes back at what was charged
     * for it (its share of the bill's discount off, of its tax on). Resalable stock goes back into the
     * batches it was sold from (not an expired one); opened, damaged or expired stock doesn't. Money is
     * refunded up to what was paid; the rest of the value comes off what is still owed.
     *
     * @param  list<array{invoice_item_id: int, quantity: int, condition: string}>  $items
     */
    public function returnSale(Invoice $invoice, array $items, string $reason, ?string $method, ?string $key, User $user): SalesReturn
    {
        try {
            return DatabaseConflicts::retry(function () use ($invoice, $items, $reason, $method, $key, $user): SalesReturn {
                if ($key && ($done = SalesReturn::query()->where('idempotency_key', $key)->first())) {
                    return $done->load('items', 'invoice');
                }

                return DB::transaction(fn (): SalesReturn => $this->writeReturn($invoice, $items, $reason, $method, $key, $user));
            });
        } catch (UniqueConstraintViolationException $e) {
            return (SalesReturn::query()->where('idempotency_key', $key)->first() ?? throw $e)->load('items', 'invoice');
        }
    }

    private function writeReturn(Invoice $invoice, array $items, string $reason, ?string $method, ?string $key, User $user): SalesReturn
    {
        $locked = Invoice::query()->lockForUpdate()->findOrFail($invoice->id);
        if ($locked->status === 'void') {
            throw ValidationException::withMessages(['invoice' => ['This bill was cancelled.']]);
        }
        $return = SalesReturn::query()->create(['invoice_id' => $locked->id, 'reason' => $reason, 'method' => $method, 'idempotency_key' => $key, 'created_by' => $user->id]);
        $return->forceFill(['number' => sprintf('SR-%s-%05d', now()->format('Y'), $return->id)])->save();

        $subtotal = max(1, $this->paisa($locked->subtotal));
        $total = 0;
        foreach ($items as $i => $row) {
            $fail = fn (string $m) => throw ValidationException::withMessages(["items.{$i}" => [$m]]);
            $line = InvoiceItem::query()->where('invoice_id', $locked->id)->whereKey($row['invoice_item_id'])->where('kind', 'product')->lockForUpdate()->first()
                ?? $fail('Only medicines and products on this bill can be returned.');
            $quantity = (int) $row['quantity'];
            if ($quantity <= 0 || $quantity > $line->quantity - $line->returned_quantity) {
                $fail('More than was sold (and not yet returned) on "'.$line->description.'".');
            }
            $base = $quantity * max(1, (int) $line->unit_base_quantity);
            $lineAmount = $this->paisa($line->amount);
            $amount = (int) round(($lineAmount - $lineAmount * $this->paisa($locked->discount) / $subtotal + $this->paisa($line->tax_amount)) * $quantity / $line->quantity);

            $restocked = false;
            if ($row['condition'] === 'resalable' && $line->product_id) {
                $product = Product::withTrashed()->lockForUpdate()->find($line->product_id);
                $left = $base;
                // Back into the batches it came from, newest allocation first; never into an expired batch.
                foreach (InvoiceItemBatch::query()->where('invoice_item_id', $line->id)->orderByDesc('id')->lockForUpdate()->get() as $allocation) {
                    $batch = Batch::query()->find($allocation->batch_id);
                    $room = $allocation->base_quantity - $allocation->returned_base_quantity;
                    if ($left <= 0 || $room <= 0 || ! $batch || $batch->isExpired()) {
                        continue;
                    }
                    $back = min($left, $room);
                    $product->move($back, 'sales_return', $user, "Return {$return->number}", $locked->id, null, $batch, ['reference_type' => 'sales_return', 'reference_id' => $return->id], $line->unit_name, $quantity);
                    $allocation->increment('returned_base_quantity', $back);
                    $left -= $back;
                }
                $restocked = $left === 0;
            }
            SalesReturnItem::query()->create(['sales_return_id' => $return->id, 'invoice_item_id' => $line->id, 'quantity' => $quantity, 'base_quantity' => $base, 'amount' => $this->rupees($amount), 'condition' => $row['condition'], 'restocked' => $restocked]);
            $line->increment('returned_quantity', $quantity);
            if ($line->prescription_item_id && ($prescribed = PrescriptionItem::query()->lockForUpdate()->find($line->prescription_item_id))) {
                $prescribed->forceFill(['dispensed_quantity' => max(0, $prescribed->dispensed_quantity - $base)])->save();
            }
            $total += $amount;
        }

        // Money back up to what was paid; the rest only lowers what is owed.
        $paid = $this->paisa($locked->paid_amount);
        $refund = min($total, $paid);
        if ($refund > 0) {
            if (! in_array($method, self::METHODS, true)) {
                throw ValidationException::withMessages(['method' => ['Choose how the money is refunded.']]);
            }
            Payment::query()->create(['invoice_id' => $locked->id, 'kind' => 'refund', 'amount' => $this->rupees($refund), 'method' => $method, 'reference' => $return->number, 'paid_at' => now(), 'received_by' => $user->id]);
        }
        $returned = $this->paisa($locked->returned_amount) + $total;
        $net = $this->paisa($locked->total) - $returned;
        $paidNow = $paid - $refund;
        $locked->forceFill([
            'returned_amount' => $this->rupees($returned), 'paid_amount' => $this->rupees($paidNow),
            'status' => $paidNow >= $net ? 'paid' : ($paidNow > 0 ? 'partial' : 'unpaid'),
        ])->save();
        $return->forceFill(['total' => $this->rupees($total), 'refunded' => $this->rupees($refund)])->save();
        ClinicLog::audit($user, 'returned', 'billing', "Return {$return->number} on {$locked->number} (PKR {$this->rupees($total)}, refunded {$this->rupees($refund)}): {$reason}", $locked);

        return $return->load('items', 'invoice');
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
