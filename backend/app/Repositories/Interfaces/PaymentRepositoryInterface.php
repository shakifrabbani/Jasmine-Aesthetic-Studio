<?php

declare(strict_types=1);

namespace App\Repositories\Interfaces;

use App\Models\Payment;
use Illuminate\Database\Eloquent\Collection;

interface PaymentRepositoryInterface extends BaseRepositoryInterface
{
    public function findByUuid(string $uuid): ?Payment;

    public function updateByUuid(string $uuid, array $attributes): Payment;

    /** @return Collection<int, Payment> */
    public function forInvoice(int $invoiceId): Collection;

    /** Sum of non-refunded payments for the invoice — the source of truth invoices.paid_amount is synced from. */
    public function totalPaidForInvoice(int $invoiceId): float;
}
