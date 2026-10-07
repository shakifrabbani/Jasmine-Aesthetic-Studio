<?php

declare(strict_types=1);

namespace App\Services\Interfaces;

use App\Models\Branch;
use App\Models\BranchServiceSetting;
use App\Models\Service;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;

/**
 * What a branch offers and at what price: the salon menu (minus anything the
 * branch hides, at the branch's own prices where it sets them) plus the
 * services/deals only that branch offers. The single source every booking,
 * till sale and branch menu listing goes through.
 */
interface BranchMenuServiceInterface
{
    /** Narrows a Service query to $branch's menu and eager-loads its settings. */
    public function scopeToBranch(Builder $query, Branch $branch, bool $includeHidden = false): Builder;

    public function settingFor(Service $service, Branch $branch): ?BranchServiceSetting;

    public function isOffered(Service $service, Branch $branch): bool;

    /** 422 when $branch doesn't offer $service. */
    public function assertOffered(Service $service, Branch $branch): void;

    /** What a client pays for $service at $branch. */
    public function priceAt(Service $service, Branch $branch): float;

    /**
     * A salon-menu item's settings at $branch: own price/sale price and/or
     * hidden there.
     *
     * @param  array{is_hidden?: bool, price?: float|null, discount_price?: float|null}  $data
     */
    public function updateSettings(Service $service, Branch $branch, array $data, ?User $actor): BranchServiceSetting;

    /** Back to the salon defaults at $branch (visible, salon prices). */
    public function resetSettings(Service $service, Branch $branch, ?User $actor): void;
}
