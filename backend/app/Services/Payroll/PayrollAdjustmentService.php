<?php

declare(strict_types=1);

namespace App\Services\Payroll;

use App\Enums\AdjustmentKind;
use App\Enums\PayrollStatus;
use App\Models\Payroll;
use App\Models\PayrollAdjustment;
use App\Models\Staff;
use App\Models\User;
use App\Services\Interfaces\ActivityLogServiceInterface;
use App\Support\Money;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Validation\ValidationException;

/**
 * One-off bonuses / allowances (earnings) and penalties / absence cuts
 * (deductions) for a month. They sit "unclaimed" until a payroll takes them;
 * after that they are part of that payroll's record and can't be edited —
 * void the payroll to get them back, or add an offsetting entry next month.
 */
final class PayrollAdjustmentService
{
    public function __construct(private readonly ActivityLogServiceInterface $activityLog) {}

    /** @param  array{staff_uuid?: string, period?: string, kind?: string}  $filters */
    public function list(array $filters, int $perPage = 15): LengthAwarePaginator
    {
        return PayrollAdjustment::query()->with('staff:id,uuid,name,designation,branch_id', 'createdBy:id,name')
            ->when($filters['staff_uuid'] ?? null, fn ($q, $uuid) => $q->whereHas('staff', fn ($s) => $s->where('uuid', $uuid)))
            ->when($filters['period'] ?? null, fn ($q, $period) => $q->where('period', $period))
            ->when($filters['kind'] ?? null, fn ($q, $kind) => $q->where('kind', $kind))
            ->orderByDesc('period')->orderByDesc('id')
            ->paginate($perPage);
    }

    public function find(string $uuid): PayrollAdjustment
    {
        return PayrollAdjustment::query()->with('staff')->where('uuid', $uuid)->first()
            ?? throw (new ModelNotFoundException)->setModel(PayrollAdjustment::class, [$uuid]);
    }

    /** @param  array{period: string, kind: string, category: string, amount: float|int|string, reason?: ?string}  $data */
    public function create(Staff $staff, array $data, ?User $actor): PayrollAdjustment
    {
        $this->assertCategory($data['kind'], $data['category']);
        $this->assertMonthOpen($staff, $data['period']);

        $adjustment = PayrollAdjustment::query()->create([
            'branch_id' => $staff->branch_id,
            'staff_id' => $staff->getKey(),
            'period' => $data['period'],
            'kind' => $data['kind'],
            'category' => $data['category'],
            'amount' => round((float) $data['amount'], 2),
            'reason' => $data['reason'] ?? null,
            'created_by' => $actor?->getKey(),
        ]);

        $this->activityLog->log($actor, 'payroll_adjustment.created', ucfirst($data['kind']).' of '.Money::format($adjustment->amount)." for {$staff->name} ({$data['period']})", $adjustment);

        return $adjustment->load('staff', 'createdBy:id,name');
    }

    /** @param  array{kind?: string, category?: string, amount?: float|int|string, reason?: ?string}  $data */
    public function update(PayrollAdjustment $adjustment, array $data, ?User $actor): PayrollAdjustment
    {
        $this->assertUnclaimed($adjustment);
        $this->assertCategory($data['kind'] ?? $adjustment->kind->value, $data['category'] ?? $adjustment->category);

        $adjustment->update($data);
        $this->activityLog->log($actor, 'payroll_adjustment.updated', "Adjustment for {$adjustment->staff->name} ({$adjustment->period}) updated", $adjustment);

        return $adjustment->load('staff', 'createdBy:id,name');
    }

    public function delete(PayrollAdjustment $adjustment, ?User $actor): void
    {
        $this->assertUnclaimed($adjustment);
        $adjustment->delete();
        $this->activityLog->log($actor, 'payroll_adjustment.deleted', 'Adjustment of '.Money::format($adjustment->amount)." for {$adjustment->staff->name} ({$adjustment->period}) removed", $adjustment);
    }

    private function assertCategory(string $kind, string $category): void
    {
        if (! in_array($category, AdjustmentKind::from($kind)->categories(), true)) {
            throw ValidationException::withMessages(['category' => ["\"{$category}\" is not a valid {$kind} type."]]);
        }
    }

    private function assertUnclaimed(PayrollAdjustment $adjustment): void
    {
        if ($adjustment->payroll_id !== null) {
            throw ValidationException::withMessages(['adjustment' => ['This is already part of a payroll. Void that payroll first, or add an offsetting entry.']]);
        }
    }

    /** A month whose payroll is already out for approval / approved can't take new entries. */
    private function assertMonthOpen(Staff $staff, string $period): void
    {
        $locked = Payroll::query()->where('staff_id', $staff->getKey())->where('period', $period)
            ->whereIn('status', [PayrollStatus::PendingApproval->value, PayrollStatus::Approved->value])->exists();

        if ($locked) {
            throw ValidationException::withMessages(['period' => ["{$staff->name}'s payroll for {$period} is already past draft. Void it to change that month, or put this in next month."]]);
        }
    }
}
