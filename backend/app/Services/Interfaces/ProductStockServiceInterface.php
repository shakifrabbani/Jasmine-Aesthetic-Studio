<?php

declare(strict_types=1);

namespace App\Services\Interfaces;

use App\Enums\StockMovementType;
use App\Models\Invoice;
use App\Models\Product;
use App\Models\User;
use Illuminate\Pagination\LengthAwarePaginator;

/**
 * The stock ledger: the only code that changes products.stock_quantity.
 * Every change is one atomic UPDATE plus a product_stock_movements row.
 */
interface ProductStockServiceInterface
{
    /**
     * Takes what a bill sold off the shelf (counted products only).
     *
     * A sale can never take more than is there: the units are claimed with
     * a conditional update, so two tills selling the last one can't both
     * succeed (the second is refused). An offline sale is the exception —
     * the client already has the goods — so with $allowShortfall it is
     * recorded anyway, stock goes below zero, and each such line comes back
     * as a note for an admin to review.
     *
     * @param  array<int, array{product: Product, quantity: int}>  $lines
     * @return string[] shortfall notes (only when $allowShortfall)
     */
    public function sell(Invoice $invoice, array $lines, ?User $actor, bool $allowShortfall = false): array;

    /** A voided bill's units go back on the shelf — once, however often this is called. */
    public function returnForInvoice(Invoice $invoice, ?User $actor): void;

    /** A manual change by an admin (restock, or a correction); $change is signed. */
    public function adjust(Product $product, int $change, StockMovementType $type, ?string $note, ?User $actor): void;

    /** The units a new product starts with, as its first ledger row. */
    public function recordOpening(Product $product, ?User $actor): void;

    public function history(Product $product, int $perPage = 15): LengthAwarePaginator;
}
