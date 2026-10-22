<?php

declare(strict_types=1);

namespace App\Services;

use App\Enums\StockMovementType;
use App\Models\Invoice;
use App\Models\Product;
use App\Models\ProductStockMovement;
use App\Models\User;
use App\Services\Interfaces\ActivityLogServiceInterface;
use App\Services\Interfaces\ProductStockServiceInterface;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Stock moves only through here. Each change is a single conditional UPDATE
 * (never read-then-write, never a locking read — MariaDB refuses those with
 * error 1020 when another till changed the row first), followed by the
 * ledger row that says why. A sale that can't be covered fails inside the
 * caller's transaction and nothing is taken.
 */
final class ProductStockService implements ProductStockServiceInterface
{
    public function __construct(private readonly ActivityLogServiceInterface $activityLog) {}

    public function sell(Invoice $invoice, array $lines, ?User $actor, bool $allowShortfall = false): array
    {
        // Always in the same order (by product), so two tills selling the
        // same products together lock their rows in the same sequence.
        usort($lines, fn (array $a, array $b): int => $a['product']->getKey() <=> $b['product']->getKey());

        $shortfalls = [];

        foreach ($lines as ['product' => $product, 'quantity' => $quantity]) {
            if (! $product->track_stock) {
                continue;
            }

            $claimed = $this->table($product)->where('stock_quantity', '>=', $quantity)->decrement('stock_quantity', $quantity);

            if ($claimed === 0) {
                $left = $this->stockOf($product);

                if (! $allowShortfall) {
                    throw ValidationException::withMessages([
                        'products' => [$left <= 0
                            ? "\"{$product->name}\" is out of stock."
                            : "Only {$left} of \"{$product->name}\" left in stock."],
                    ]);
                }

                $this->table($product)->decrement('stock_quantity', $quantity);
                $shortfalls[] = ($left <= 0 ? "\"{$product->name}\" was out of stock" : "Only {$left} of \"{$product->name}\" were in stock")
                    ." but {$quantity} sold offline — stock is now ".($left - $quantity).'.';
            }

            $this->record($product, StockMovementType::Sale, -$quantity, $actor, $invoice->getKey(), null);
        }

        return $shortfalls;
    }

    public function returnForInvoice(Invoice $invoice, ?User $actor): void
    {
        // What this bill has taken so far, per product: sales minus anything
        // already returned. Only that comes back — so calling this twice, or
        // for a product that was never counted, puts nothing back twice.
        $net = ProductStockMovement::query()
            ->where('invoice_id', $invoice->getKey())
            ->whereIn('type', [StockMovementType::Sale->value, StockMovementType::Void->value])
            ->groupBy('product_id')
            ->selectRaw('product_id, SUM(quantity_change) as net')
            ->pluck('net', 'product_id');

        foreach ($net as $productId => $taken) {
            if ((int) $taken >= 0) {
                continue;
            }

            /** @var Product|null $product */
            $product = Product::withoutGlobalScopes()->withTrashed()->find($productId);
            if (! $product) {
                continue;
            }

            $back = -(int) $taken;
            $this->table($product)->increment('stock_quantity', $back);
            $this->record($product, StockMovementType::Void, $back, $actor, $invoice->getKey(), null);
        }
    }

    public function adjust(Product $product, int $change, StockMovementType $type, ?string $note, ?User $actor): void
    {
        if (! $product->track_stock) {
            throw ValidationException::withMessages(['change' => ["Stock isn't counted for \"{$product->name}\" — turn on stock counting first."]]);
        }

        DB::transaction(function () use ($product, $change, $type, $note, $actor): void {
            if ($change < 0) {
                $removed = $this->table($product)->where('stock_quantity', '>=', -$change)->decrement('stock_quantity', -$change);

                if ($removed === 0) {
                    throw ValidationException::withMessages(['change' => ['Only '.max(0, $this->stockOf($product))." of \"{$product->name}\" in stock — can't remove ".(-$change).'.']]);
                }
            } else {
                $this->table($product)->increment('stock_quantity', $change);
            }

            $this->record($product, $type, $change, $actor, null, $note);
        });

        $this->activityLog->log(
            $actor,
            'product.stock_adjusted',
            sprintf('Stock of "%s" %s by %d%s', $product->name, $change >= 0 ? 'raised' : 'lowered', abs($change), $note ? " ({$note})" : ''),
            $product,
        );
    }

    public function recordOpening(Product $product, ?User $actor): void
    {
        if ($product->track_stock && $product->stock_quantity !== 0) {
            $this->record($product, StockMovementType::Opening, $product->stock_quantity, $actor, null, null);
        }
    }

    public function history(Product $product, int $perPage = 15): LengthAwarePaginator
    {
        return ProductStockMovement::query()
            ->where('product_id', $product->getKey())
            ->with(['user:id,name', 'invoice:id,uuid,invoice_number'])
            ->latest('created_at')
            ->latest('id')
            ->paginate($perPage)
            ->withQueryString();
    }

    /** The product's row, past the branch scope and soft deletes (an offline sale may reach a product removed since). */
    private function table(Product $product): Builder
    {
        return Product::withoutGlobalScopes()->whereKey($product->getKey());
    }

    private function stockOf(Product $product): int
    {
        return (int) $this->table($product)->value('stock_quantity');
    }

    private function record(Product $product, StockMovementType $type, int $change, ?User $actor, ?int $invoiceId, ?string $note): void
    {
        ProductStockMovement::query()->create([
            'product_id' => $product->getKey(),
            'branch_id' => $product->branch_id,
            'type' => $type->value,
            'quantity_change' => $change,
            'balance_after' => $this->stockOf($product),
            'invoice_id' => $invoiceId,
            'user_id' => $actor?->getKey(),
            'note' => $note,
        ]);
    }
}
