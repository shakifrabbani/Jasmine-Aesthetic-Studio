<?php

declare(strict_types=1);

namespace App\Services\Interfaces;

use App\Models\CashSession;
use App\Models\Payment;
use App\Models\User;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Pagination\LengthAwarePaginator;

interface PaymentServiceInterface
{
    public function list(int $perPage = 15): LengthAwarePaginator;

    public function find(string $uuid): Payment;

    /** @return Collection<int, Payment> */
    public function forInvoice(string $invoiceUuid): Collection;

    /**
     * @throws \Illuminate\Validation\ValidationException if amount <= 0 or
     *         would take the invoice's paid total above its total (full or
     *         partial only — never overpay).
     */
    public function record(array $data, ?User $actor): Payment;

    /**
     * Full or partial refund of a completed payment — records a new
     * negative-of-original-direction ledger entry by flipping this payment's
     * own status rather than creating a separate reversing row, then
     * re-syncs the parent invoice's balance. $drawer: the open counter
     * session a cash refund is paid out of (null = not from a drawer).
     */
    public function refund(string $uuid, ?User $actor, ?CashSession $drawer = null): Payment;
}
