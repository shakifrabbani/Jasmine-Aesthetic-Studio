<?php

declare(strict_types=1);

namespace App\Traits;

use App\Models\Branch;
use App\Models\Scopes\BranchScope;
use App\Support\BranchContext;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Marks a model as owned by a branch (it has a `branch_id` column).
 *
 * - Reads/updates/deletes are automatically filtered to the request's
 *   branch whenever one is set (BranchScope) — a Branch Admin asking for
 *   another branch's record by uuid simply gets a 404.
 * - New rows default their branch_id to the request's branch, as a safety
 *   net under the explicit BranchContext::resolveForWrite() calls in the
 *   services: a row is never written with no branch while a branch is in
 *   context.
 *
 * Add `branch_id` to the model's $fillable/$hidden alongside `use
 * BelongsToBranch;` — that's the whole integration.
 */
trait BelongsToBranch
{
    public static function bootBelongsToBranch(): void
    {
        static::addGlobalScope(new BranchScope);

        static::creating(function (Model $model): void {
            if ($model->getAttribute('branch_id') === null) {
                $model->setAttribute('branch_id', app(BranchContext::class)->id());
            }
        });
    }

    public function branch(): BelongsTo
    {
        // withTrashed: a soft-deleted branch's history must still render
        // its name on old invoices/reports.
        return $this->belongsTo(Branch::class)->withTrashed();
    }
}
