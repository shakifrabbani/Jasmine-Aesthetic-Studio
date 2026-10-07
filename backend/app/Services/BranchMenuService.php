<?php

declare(strict_types=1);

namespace App\Services;

use App\Models\Branch;
use App\Models\BranchServiceSetting;
use App\Models\Service;
use App\Models\User;
use App\Services\Interfaces\ActivityLogServiceInterface;
use App\Services\Interfaces\BranchMenuServiceInterface;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Validation\ValidationException;

final class BranchMenuService implements BranchMenuServiceInterface
{
    public function __construct(private readonly ActivityLogServiceInterface $activityLog) {}

    public function scopeToBranch(Builder $query, Branch $branch, bool $includeHidden = false): Builder
    {
        $branchId = $branch->getKey();

        $query
            ->where(fn (Builder $q) => $q->whereNull('services.branch_id')->orWhere('services.branch_id', $branchId))
            ->with(['branchSetting' => fn ($q) => $q->where('branch_id', $branchId)]);

        if (! $includeHidden) {
            $query->whereDoesntHave('branchSettings', fn (Builder $q) => $q->where('branch_id', $branchId)->where('is_hidden', true));
        }

        return $query;
    }

    public function settingFor(Service $service, Branch $branch): ?BranchServiceSetting
    {
        // Reuse a setting already eager-loaded for this branch (menu queries).
        $loaded = $service->loadedBranchSetting();
        if ($loaded !== null && $loaded->branch_id === $branch->getKey()) {
            return $loaded;
        }

        return BranchServiceSetting::query()
            ->where('branch_id', $branch->getKey())
            ->where('service_id', $service->getKey())
            ->first();
    }

    public function isOffered(Service $service, Branch $branch): bool
    {
        if ($service->isBranchOnly()) {
            return $service->branch_id === $branch->getKey();
        }

        return ! $this->settingFor($service, $branch)?->is_hidden;
    }

    public function assertOffered(Service $service, Branch $branch): void
    {
        if (! $this->isOffered($service, $branch)) {
            throw ValidationException::withMessages([
                'service_uuid' => ["\"{$service->name}\" isn't offered at {$branch->name}."],
            ]);
        }
    }

    public function priceAt(Service $service, Branch $branch): float
    {
        return round($service->effectivePrice($service->isBranchOnly() ? null : $this->settingFor($service, $branch)), 2);
    }

    public function updateSettings(Service $service, Branch $branch, array $data, ?User $actor): BranchServiceSetting
    {
        if ($service->isBranchOnly()) {
            throw ValidationException::withMessages([
                'service' => ['This item belongs to one branch — edit it directly instead.'],
            ]);
        }

        $setting = BranchServiceSetting::query()->firstOrNew([
            'branch_id' => $branch->getKey(),
            'service_id' => $service->getKey(),
        ]);

        foreach (['is_hidden', 'price', 'discount_price'] as $field) {
            if (array_key_exists($field, $data)) {
                $setting->{$field} = $data[$field];
            }
        }

        // A sale price must undercut the regular price it's paired with.
        $listPrice = $setting->price !== null ? (float) $setting->price : (float) $service->price;
        if ($setting->discount_price !== null && (float) $setting->discount_price >= $listPrice) {
            throw ValidationException::withMessages([
                'discount_price' => ['The sale price must be lower than the regular price ('.number_format($listPrice).').'],
            ]);
        }

        $setting->is_hidden = (bool) $setting->is_hidden;
        $setting->save();

        PublicContentService::forgetServicesCache();
        $this->activityLog->log(
            $actor,
            'branch_menu.updated',
            $setting->is_hidden
                ? "\"{$service->name}\" hidden at {$branch->name}"
                : "\"{$service->name}\" set for {$branch->name}".($setting->overridesPrice() ? ' at '.number_format($service->effectivePrice($setting)) : ''),
            $service,
        );

        return $setting;
    }

    public function resetSettings(Service $service, Branch $branch, ?User $actor): void
    {
        BranchServiceSetting::query()
            ->where('branch_id', $branch->getKey())
            ->where('service_id', $service->getKey())
            ->delete();

        PublicContentService::forgetServicesCache();
        $this->activityLog->log($actor, 'branch_menu.reset', "\"{$service->name}\" back to the salon defaults at {$branch->name}", $service);
    }
}
