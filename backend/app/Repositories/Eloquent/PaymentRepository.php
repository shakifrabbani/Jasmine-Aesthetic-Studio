<?php

declare(strict_types=1);

namespace App\Repositories\Eloquent;

use App\Enums\PaymentTransactionStatus;
use App\Models\Customer;
use App\Models\Payment;
use App\Repositories\Interfaces\PaymentRepositoryInterface;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Pagination\LengthAwarePaginator;

class PaymentRepository extends BaseRepository implements PaymentRepositoryInterface
{
    protected array $filterable = ['method', 'status'];

    protected array $sortable = ['paid_at', 'amount', 'created_at'];

    protected string $defaultSortColumn = 'paid_at';

    private const array WITH = ['branch', 'invoice:id,uuid,invoice_number', 'customer:id,uuid,name,phone'];

    public function __construct(Payment $model)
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

    public function findByUuid(string $uuid): ?Payment
    {
        /** @var Payment|null */
        return $this->model->newQuery()->with(self::WITH)->where('uuid', $uuid)->first();
    }

    public function updateByUuid(string $uuid, array $attributes): Payment
    {
        $payment = $this->model->newQuery()->where('uuid', $uuid)->first()
            ?? throw (new ModelNotFoundException)->setModel(Payment::class, [$uuid]);

        $payment->update($attributes);

        return $this->findByUuid($uuid) ?? $payment;
    }

    public function forInvoice(int $invoiceId): Collection
    {
        return $this->model->newQuery()
            ->where('invoice_id', $invoiceId)
            ->latest('paid_at')
            ->get();
    }

    public function totalPaidForInvoice(int $invoiceId): float
    {
        return (float) $this->model->newQuery()
            ->where('invoice_id', $invoiceId)
            ->where('status', PaymentTransactionStatus::Completed->value)
            ->sum('amount');
    }

    protected function applyFilters(Builder $query): Builder
    {
        $query = parent::applyFilters($query);

        $filters = request()->query('filter');
        $customerUuid = is_array($filters) ? ($filters['customer'] ?? null) : null;

        if ($customerUuid) {
            $customerId = Customer::query()->where('uuid', $customerUuid)->value('id');
            $query->where('customer_id', $customerId);
        }

        if ($dateFrom = request()->query('date_from')) {
            $query->whereDate('paid_at', '>=', $dateFrom);
        }

        if ($dateTo = request()->query('date_to')) {
            $query->whereDate('paid_at', '<=', $dateTo);
        }

        return $query;
    }
}
