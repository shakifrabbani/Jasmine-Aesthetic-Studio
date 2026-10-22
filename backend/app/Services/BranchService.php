<?php

declare(strict_types=1);

namespace App\Services;

use App\Enums\BookingStatus;
use App\Enums\BranchStatus;
use App\Enums\InvoicePaymentStatus;
use App\Enums\PaymentTransactionStatus;
use App\Enums\StaffStatus;
use App\Enums\UserRole;
use App\Models\Booking;
use App\Models\Branch;
use App\Models\Expense;
use App\Models\Invoice;
use App\Models\Payment;
use App\Models\Product;
use App\Models\Scopes\BranchScope;
use App\Models\Service;
use App\Models\Staff;
use App\Models\User;
use App\Repositories\Interfaces\BranchRepositoryInterface;
use App\Services\Interfaces\ActivityLogServiceInterface;
use App\Services\Interfaces\BranchServiceInterface;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Arr;
use Illuminate\Support\Carbon;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Laravel\Sanctum\PersonalAccessToken;

final class BranchService implements BranchServiceInterface
{
    public function __construct(
        private readonly BranchRepositoryInterface $repository,
        private readonly ActivityLogServiceInterface $activityLog,
    ) {}

    public function list(int $perPage = 15): LengthAwarePaginator
    {
        return $this->repository->paginate($perPage);
    }

    public function options(bool $activeOnly = false): Collection
    {
        return $this->repository->options($activeOnly);
    }

    public function find(string $uuid): Branch
    {
        return $this->repository->findByUuid($uuid)
            ?? throw (new ModelNotFoundException)->setModel(Branch::class, [$uuid]);
    }

    public function create(array $data, ?User $actor): Branch
    {
        $code = Str::upper((string) $data['code']);

        if ($this->repository->codeExists($code)) {
            throw ValidationException::withMessages(['code' => ['This branch code is already in use (codes are never reused).']]);
        }

        /** @var Branch $branch */
        $branch = $this->repository->create([
            ...Arr::except($data, ['code', 'slug']),
            'code' => $code,
            'slug' => $this->uniqueSlug($data['name']),
            'status' => $data['status'] ?? BranchStatus::Active->value,
            'display_order' => $data['display_order'] ?? 0,
        ]);

        $this->activityLog->log($actor, 'branch.created', "New branch \"{$branch->name}\" ({$branch->code}) created");

        return $this->find($branch->uuid);
    }

    public function update(string $uuid, array $data, ?User $actor): Branch
    {
        $existing = $this->find($uuid);
        $previousStatus = $existing->status;

        $attributes = Arr::except($data, ['code', 'slug']);
        $attributes['display_order'] = $data['display_order'] ?? $existing->display_order;
        if (isset($data['name']) && $data['name'] !== $existing->name) {
            $attributes['slug'] = $this->uniqueSlug($data['name'], $existing->getKey());
        }

        $existing->update($attributes);
        $branch = $this->find($uuid);

        if ($previousStatus !== $branch->status && $branch->status === BranchStatus::Inactive) {
            $this->revokeAdminSessions($branch);
        }

        $this->activityLog->log($actor, 'branch.updated', "Branch \"{$branch->name}\" was updated");

        return $branch;
    }

    public function setStatus(string $uuid, string $status, ?User $actor): Branch
    {
        $branch = $this->find($uuid);
        $branch->update(['status' => $status]);

        if ($status === BranchStatus::Inactive->value) {
            $this->revokeAdminSessions($branch);
        }

        $verb = $status === BranchStatus::Active->value ? 'activated' : 'deactivated';
        $this->activityLog->log($actor, "branch.{$verb}", "Branch \"{$branch->name}\" was {$verb}");

        return $this->find($uuid);
    }

    public function delete(string $uuid, ?User $actor): void
    {
        $branch = $this->find($uuid);

        if ($this->repository->hasHistory($branch->getKey())) {
            throw ValidationException::withMessages([
                'branch' => ['This branch has staff, appointments, sales or expenses on record. Deactivate it instead — that keeps its history intact.'],
            ]);
        }

        if (Service::withTrashed()->where('branch_id', $branch->getKey())->exists()) {
            throw ValidationException::withMessages([
                'branch' => ['This branch has its own services or deals on its menu. Deactivate it instead.'],
            ]);
        }

        // Its products (and their stock) belong to this branch alone.
        if (Product::withoutGlobalScopes()->where('branch_id', $branch->getKey())->whereNull('deleted_at')->exists()) {
            throw ValidationException::withMessages([
                'branch' => ['This branch has products on its shelf. Deactivate it instead, or delete its products first.'],
            ]);
        }

        if (User::query()->where('branch_id', $branch->getKey())->exists()) {
            throw ValidationException::withMessages([
                'branch' => ['Remove or reassign this branch\'s admin accounts before deleting it.'],
            ]);
        }

        $branch->delete();

        $this->activityLog->log($actor, 'branch.deleted', "Branch \"{$branch->name}\" was deleted");
    }

    public function overview(): array
    {
        $today = Carbon::today();
        $monthStart = $today->copy()->startOfMonth();
        $monthEnd = $today->copy()->endOfMonth();

        // One grouped query per metric across ALL branches (BranchScope off —
        // see BranchRepository's docblock), then stitched per branch below.
        $todaySales = $this->sumByBranch(Invoice::class, 'total', fn ($q) => $q->whereDate('issue_date', $today)->where('payment_status', '!=', InvoicePaymentStatus::Cancelled->value));
        $monthSales = $this->sumByBranch(Invoice::class, 'total', fn ($q) => $q->whereBetween('issue_date', [$monthStart->toDateString(), $monthEnd->toDateString()])->where('payment_status', '!=', InvoicePaymentStatus::Cancelled->value));
        $todayCollected = $this->sumByBranch(Payment::class, 'amount', fn ($q) => $q
            ->where('status', PaymentTransactionStatus::Completed->value)
            ->whereDate('paid_at', $today));
        $monthExpenses = $this->sumByBranch(Expense::class, 'amount', fn ($q) => $q->whereBetween('date', [$monthStart->toDateString(), $monthEnd->toDateString()]));
        $todayAppointments = $this->countByBranch(Booking::class, fn ($q) => $q->whereDate('scheduled_at', $today));
        $pendingAppointments = $this->countByBranch(Booking::class, fn ($q) => $q->where('status', BookingStatus::Pending->value));
        $activeStaff = $this->countByBranch(Staff::class, fn ($q) => $q->where('status', StaffStatus::Active->value));

        return $this->repository->options()->map(fn (Branch $branch) => [
            'branch' => [
                'uuid' => $branch->uuid,
                'name' => $branch->name,
                'code' => $branch->code,
                'city' => $branch->city,
                'status' => $branch->status->value,
            ],
            'today_sales' => (float) ($todaySales[$branch->id] ?? 0),
            'today_collected' => (float) ($todayCollected[$branch->id] ?? 0),
            'month_sales' => (float) ($monthSales[$branch->id] ?? 0),
            'month_expenses' => (float) ($monthExpenses[$branch->id] ?? 0),
            'month_profit' => round((float) ($monthSales[$branch->id] ?? 0) - (float) ($monthExpenses[$branch->id] ?? 0), 2),
            'today_appointments' => (int) ($todayAppointments[$branch->id] ?? 0),
            'pending_appointments' => (int) ($pendingAppointments[$branch->id] ?? 0),
            'active_staff' => (int) ($activeStaff[$branch->id] ?? 0),
        ])->values()->all();
    }

    /**
     * @param  class-string<Model>  $model
     * @return \Illuminate\Support\Collection<int, string|float>
     */
    private function sumByBranch(string $model, string $column, callable $constrain): \Illuminate\Support\Collection
    {
        $query = $model::withoutGlobalScope(BranchScope::class)->toBase();
        $constrain($query);

        return $query->whereNotNull('branch_id')->groupBy('branch_id')
            ->selectRaw("branch_id, SUM({$column}) as aggregate")
            ->pluck('aggregate', 'branch_id');
    }

    /**
     * @param  class-string<Model>  $model
     * @return \Illuminate\Support\Collection<int, int|string>
     */
    private function countByBranch(string $model, callable $constrain): \Illuminate\Support\Collection
    {
        $query = $model::withoutGlobalScope(BranchScope::class)->toBase();
        $constrain($query);

        return $query->whereNotNull('branch_id')->groupBy('branch_id')
            ->selectRaw('branch_id, COUNT(*) as aggregate')
            ->pluck('aggregate', 'branch_id');
    }

    /**
     * A deactivated branch's admins must be locked out immediately, not at
     * their token's natural expiry — ResolveBranchContext would refuse them
     * anyway, but revoking makes the POS drop to its login screen cleanly.
     */
    private function revokeAdminSessions(Branch $branch): void
    {
        $adminIds = User::query()
            ->where('branch_id', $branch->getKey())
            ->whereIn('role', [UserRole::BranchAdmin->value, UserRole::PosUser->value])
            ->pluck('id');

        if ($adminIds->isNotEmpty()) {
            PersonalAccessToken::query()
                ->where('tokenable_type', (new User)->getMorphClass())
                ->whereIn('tokenable_id', $adminIds)
                ->delete();
        }
    }

    private function uniqueSlug(string $name, ?int $ignoreId = null): string
    {
        $base = Str::slug($name) ?: 'branch';
        $slug = $base;
        $suffix = 2;

        while ($this->repository->slugExists($slug, $ignoreId)) {
            $slug = "{$base}-{$suffix}";
            $suffix++;
        }

        return $slug;
    }
}
