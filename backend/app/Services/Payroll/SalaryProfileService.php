<?php

declare(strict_types=1);

namespace App\Services\Payroll;

use App\Enums\CommissionBasis;
use App\Enums\SalaryType;
use App\Models\Service;
use App\Models\Staff;
use App\Models\StaffSalaryProfile;
use App\Models\User;
use App\Services\Interfaces\ActivityLogServiceInterface;
use App\Support\Money;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * A staff member's pay terms over time. A change is a NEW profile with an
 * effective date — earlier months keep being worked out on the terms that
 * applied then. staff.salary mirrors the base salary in force today so the
 * existing staff form and listings stay right.
 */
final class SalaryProfileService
{
    public function __construct(private readonly ActivityLogServiceInterface $activityLog) {}

    /** @return Collection<int, StaffSalaryProfile> newest first */
    public function history(Staff $staff): Collection
    {
        return StaffSalaryProfile::query()->with(['services:id,uuid,name', 'createdBy:id,name'])
            ->where('staff_id', $staff->getKey())->orderByDesc('effective_from')->get();
    }

    public function current(Staff $staff): ?StaffSalaryProfile
    {
        return StaffSalaryProfile::query()->with('services:id,uuid,name')->where('staff_id', $staff->getKey())
            ->whereDate('effective_from', '<=', today()->toDateString())->orderByDesc('effective_from')->first();
    }

    /**
     * @param  array{effective_from: string, salary_type: string, base_salary?: float|int|string|null, commission_basis?: ?string, commission_rate?: float|int|string|null, incentive_type?: ?string, incentive_value?: float|int|string|null, incentive_target?: float|int|string|null, notes?: ?string, service_uuids?: list<string>}  $data
     */
    public function create(Staff $staff, array $data, ?User $actor): StaffSalaryProfile
    {
        if (StaffSalaryProfile::query()->where('staff_id', $staff->getKey())->whereDate('effective_from', $data['effective_from'])->exists()) {
            throw ValidationException::withMessages(['effective_from' => ['There is already a salary change effective on that date.']]);
        }

        // Only the parts of the pay structure this salary type actually uses are stored.
        $type = SalaryType::from($data['salary_type']);
        $commission = $type->paysCommission();
        $incentive = $type->paysIncentive();
        $selected = $commission && ($data['commission_basis'] ?? null) === CommissionBasis::SelectedServices->value;

        $serviceIds = $selected ? Service::query()->whereIn('uuid', $data['service_uuids'] ?? [])->pluck('id')->all() : [];

        $profile = DB::transaction(function () use ($staff, $data, $serviceIds, $actor, $type, $commission, $incentive): StaffSalaryProfile {
            $profile = StaffSalaryProfile::query()->create([
                'branch_id' => $staff->branch_id,
                'staff_id' => $staff->getKey(),
                'effective_from' => $data['effective_from'],
                'salary_type' => $type,
                'base_salary' => $type->paysBase() ? ($data['base_salary'] ?? 0) : 0,
                'commission_basis' => $commission ? ($data['commission_basis'] ?? null) : null,
                'commission_rate' => $commission ? ($data['commission_rate'] ?? 0) : 0,
                'incentive_type' => $incentive ? ($data['incentive_type'] ?? null) : null,
                'incentive_value' => $incentive ? ($data['incentive_value'] ?? 0) : 0,
                'incentive_target' => $incentive ? ($data['incentive_target'] ?? 0) : 0,
                'notes' => $data['notes'] ?? null,
                'created_by' => $actor?->getKey(),
            ]);

            if ($serviceIds !== []) {
                $profile->services()->sync($serviceIds);
            }

            $this->syncStaffSalary($staff);

            return $profile;
        });

        $this->activityLog->log($actor, 'salary_profile.created', "Pay terms for {$staff->name} set: {$profile->salary_type->label()}, base ".Money::format($profile->base_salary).", from {$profile->effective_from->format('d M Y')}", $profile);

        return $profile->load(['services:id,uuid,name', 'createdBy:id,name']);
    }

    /** Keeps the legacy staff.salary column showing the base salary in force today. */
    private function syncStaffSalary(Staff $staff): void
    {
        $current = $this->current($staff);
        $staff->forceFill(['salary' => $current && $current->salary_type->paysBase() ? $current->base_salary : 0])->save();
    }
}
