<?php

declare(strict_types=1);

namespace App\Support;

use App\Models\Branch;
use Illuminate\Validation\ValidationException;

/**
 * "Which branch is this request operating on?" — answered once per request
 * and then read by every branch-owned model's global scope (BranchScope)
 * and by services deciding which branch a new record belongs to.
 *
 * Registered as a *scoped* singleton (AppServiceProvider), so under Octane
 * it is rebuilt for every request — branch state can never leak from one
 * request (or one user) into the next.
 *
 * Three states:
 * - locked to a branch  — a Branch Admin. Set by ResolveBranchContext from
 *   the user's own branch; nothing in the request can change it.
 * - focused on a branch — a Super Admin who picked one branch (X-Branch
 *   header), or a public booking for a chosen branch.
 * - empty               — a Super Admin looking at "All branches", or any
 *   unauthenticated/console context. No branch filter is applied.
 */
final class BranchContext
{
    private ?Branch $branch = null;

    private bool $locked = false;

    public function set(Branch $branch, bool $locked = false): void
    {
        if ($this->locked && $this->branch?->isNot($branch)) {
            // A Branch Admin's request must never be re-pointed at another
            // branch mid-flight, whatever code path asks for it.
            throw new \LogicException('Branch context is locked to the signed-in branch admin\'s branch.');
        }

        $this->branch = $branch;
        $this->locked = $locked;
    }

    public function branch(): ?Branch
    {
        return $this->branch;
    }

    public function id(): ?int
    {
        return $this->branch ? (int) $this->branch->getKey() : null;
    }

    public function has(): bool
    {
        return $this->branch !== null;
    }

    public function isLocked(): bool
    {
        return $this->locked;
    }

    /**
     * Decides which branch a NEW branch-owned record belongs to.
     *
     * Precedence:
     *   1. a locked context (Branch Admin) — always their own branch, any
     *      requested branch is ignored;
     *   2. an explicitly requested branch (Super Admin's "Branch" field) —
     *      which must be the focused branch when one is focused;
     *   3. a branch implied by a related record (the chosen staff member's
     *      branch, the invoiced booking's branch, ...);
     *   4. the currently focused branch (Super Admin's branch switcher);
     *   5. the only active branch, when the business has exactly one —
     *      a single-branch salon never has to think about branches at all.
     *
     * Anything else is ambiguous and is rejected rather than guessed, so
     * revenue can never be silently booked against the wrong branch.
     */
    public function resolveForWrite(?string $requestedUuid = null, int|string|null $impliedBranchId = null): Branch
    {
        $impliedBranchId = $impliedBranchId === null ? null : (int) $impliedBranchId;

        if ($this->locked && $this->branch) {
            return $this->branch;
        }

        if ($requestedUuid) {
            $branch = Branch::query()->where('uuid', $requestedUuid)->first()
                ?? throw ValidationException::withMessages(['branch_uuid' => ['The selected branch does not exist.']]);

            // A Super Admin focused on one branch can only read that branch,
            // so a record written to another would be saved and then come
            // back as "not found". Refuse it before anything is written.
            if ($this->branch && $this->branch->isNot($branch)) {
                throw ValidationException::withMessages([
                    'branch_uuid' => ["You are viewing {$this->branch->name}. Switch to {$branch->name} (or All branches) to add a record there."],
                ]);
            }

            if ($impliedBranchId !== null && $impliedBranchId !== (int) $branch->getKey()) {
                throw ValidationException::withMessages([
                    'branch_uuid' => ['The selected branch does not match the branch of the related staff member or booking.'],
                ]);
            }

            return $branch;
        }

        if ($impliedBranchId !== null) {
            return Branch::withTrashed()->findOrFail($impliedBranchId);
        }

        if ($this->branch) {
            return $this->branch;
        }

        $active = Branch::query()->active()->limit(2)->get();
        if ($active->count() === 1) {
            return $active->first();
        }

        throw ValidationException::withMessages([
            'branch_uuid' => [$active->isEmpty()
                ? 'No active branch exists yet. Create a branch first.'
                : 'Please choose a branch.'],
        ]);
    }
}
