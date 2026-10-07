<?php

declare(strict_types=1);

namespace App\Models\Scopes;

use App\Support\BranchContext;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Scope;

/**
 * Pins every query on a branch-owned model to the request's branch (see
 * BranchContext). Applies to reads AND to update/delete queries built from
 * the model, and — because Eloquent's whereHas()/withCount()/withSum()
 * apply the related model's global scopes — to relationship subqueries
 * too: `Customer::whereHas('bookings')` only ever sees this branch's
 * bookings with no extra code.
 *
 * Two flavours:
 * - direct:      the model has its own branch_id column;
 * - via $parent: the model has no branch_id but belongs to something that
 *   does (a staff member's leave/attendance rows) — scoped through that
 *   relation instead of duplicating the column.
 */
final class BranchScope implements Scope
{
    public function __construct(private readonly ?string $parentRelation = null) {}

    public function apply(Builder $builder, Model $model): void
    {
        $branchId = app(BranchContext::class)->id();

        if ($branchId === null) {
            return;
        }

        if ($this->parentRelation !== null) {
            $builder->whereHas($this->parentRelation);

            return;
        }

        $builder->where($model->qualifyColumn('branch_id'), $branchId);
    }
}
