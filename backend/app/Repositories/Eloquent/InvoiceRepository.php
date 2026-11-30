<?php

declare(strict_types=1);

namespace App\Repositories\Eloquent;

use App\Enums\InvoicePaymentStatus;
use App\Models\Customer;
use App\Models\Invoice;
use App\Repositories\Interfaces\InvoiceRepositoryInterface;
use App\Support\Like;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\DB;

class InvoiceRepository extends BaseRepository implements InvoiceRepositoryInterface
{
    protected array $searchable = ['invoice_number'];

    protected array $filterable = ['payment_status', 'source'];

    protected array $sortable = ['issue_date', 'due_date', 'total', 'created_at'];

    protected string $defaultSortColumn = 'issue_date';

    private const array WITH = ['branch', 'voidedBy:id,name', 'customer:id,uuid,name,phone,email', 'booking:id,uuid,reference', 'items', 'items.service:id,uuid,name,category', 'items.product:id,uuid,name'];

    public function __construct(Invoice $model)
    {
        parent::__construct($model);
    }

    public function paginate(int $perPage = 15, array $columns = ['*']): LengthAwarePaginator
    {
        return $this->applyQuery($this->model->newQuery())
            ->with(self::WITH)
            ->paginate($perPage, $columns)
            ->withQueryString();
    }

    public function findByUuid(string $uuid, bool $withTrashed = false): ?Invoice
    {
        $query = $withTrashed ? $this->model->newQuery()->withTrashed() : $this->model->newQuery();

        /** @var Invoice|null */
        return $query->with([...self::WITH, 'payments'])->where('uuid', $uuid)->first();
    }

    public function updateByUuid(string $uuid, array $attributes): Invoice
    {
        $invoice = $this->model->newQuery()->where('uuid', $uuid)->first()
            ?? throw (new ModelNotFoundException)->setModel(Invoice::class, [$uuid]);

        $invoice->update($attributes);

        return $this->findByUuid($uuid) ?? $invoice;
    }

    public function deleteByUuid(string $uuid): bool
    {
        return (bool) $this->model->newQuery()->where('uuid', $uuid)->first()?->delete();
    }

    public function restoreByUuid(string $uuid): bool
    {
        return (bool) $this->findByUuid($uuid, withTrashed: true)?->restore();
    }

    public function paginateTrashed(int $perPage = 15): LengthAwarePaginator
    {
        return $this->applyQuery($this->model->newQuery()->onlyTrashed())
            ->with(self::WITH)
            ->paginate($perPage)
            ->withQueryString();
    }

    public function maxSequenceForPrefix(string $prefix): int
    {
        // Locks the matching rows so two concurrent invoice creations in the
        // same transaction can't both read the same max and mint a
        // duplicate number — see InvoiceService::nextInvoiceNumber(). Raw
        // query builder on purpose: the sequence is per *prefix* (branch +
        // year), never filtered by the request's branch scope.

        return (int) DB::table('invoices')
            ->where('invoice_number', 'like', "{$prefix}%")
            ->lockForUpdate()
            ->max(DB::raw('CAST(SUBSTRING(invoice_number, '.(strlen($prefix) + 1).') AS UNSIGNED)'));
    }

    /**
     * Invoice number, or the client's name/phone — at the counter a bill is
     * usually found by who it was for, not its number.
     */
    protected function applySearch(Builder $query): Builder
    {
        $term = Like::term(request()->query('search'));

        if ($term === '') {
            return $query;
        }

        return $query->where(fn (Builder $inner) => $inner
            ->where('invoice_number', 'like', Like::contains($term))
            ->orWhereHas('customer', fn (Builder $c) => $c
                ->where('name', 'like', Like::contains($term))
                ->orWhere('phone', 'like', Like::contains($term))));
    }

    /**
     * Extends base column-equality filtering with a relation-based filter
     * (customer, by uuid) and a date range on issue_date — same pattern as
     * ReviewRepository::applyFilters().
     */
    protected function applyFilters(Builder $query): Builder
    {
        $query = parent::applyFilters($query);

        $filters = request()->query('filter');
        $customerUuid = is_array($filters) ? ($filters['customer'] ?? null) : null;

        if ($customerUuid) {
            $customerId = Customer::query()->where('uuid', $customerUuid)->value('id');
            $query->where('customer_id', $customerId);
        }

        // filter[due]=1 — bills with money still to collect.
        if (is_array($filters) && filter_var($filters['due'] ?? false, FILTER_VALIDATE_BOOLEAN)) {
            $query->whereIn('payment_status', [InvoicePaymentStatus::Unpaid->value, InvoicePaymentStatus::PartiallyPaid->value]);
        }

        if ($dateFrom = request()->query('date_from')) {
            $query->whereDate('issue_date', '>=', $dateFrom);
        }

        if ($dateTo = request()->query('date_to')) {
            $query->whereDate('issue_date', '<=', $dateTo);
        }

        return $query;
    }
}
