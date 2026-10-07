<?php

declare(strict_types=1);

namespace App\Services;

use App\Models\Branch;
use App\Models\User;
use App\Repositories\Interfaces\ActivityLogRepositoryInterface;
use App\Services\Interfaces\ActivityLogServiceInterface;
use App\Support\BranchContext;
use Illuminate\Database\Eloquent\Model;

final class ActivityLogService implements ActivityLogServiceInterface
{
    public function __construct(
        private readonly ActivityLogRepositoryInterface $repository,
        private readonly BranchContext $branchContext,
    ) {}

    public function log(?User $actor, string $action, string $description, ?Model $subject = null): void
    {
        $this->repository->create([
            'branch_id' => $this->branchIdFor($subject),
            'user_id' => $actor?->id,
            'action' => $action,
            'description' => $description,
            'subject_type' => $subject?->getMorphClass(),
            'subject_id' => $subject?->getKey(),
        ]);
    }

    /**
     * A log line belongs to the branch its subject belongs to (a booking's
     * branch, a staff member's branch), so each branch's activity feed shows
     * its own events — falling back to the request's branch, and null for
     * genuinely salon-wide events (CMS edits, catalogue changes).
     */
    private function branchIdFor(?Model $subject): ?int
    {
        if ($subject instanceof Branch) {
            return $subject->getKey();
        }

        $subjectBranchId = $subject?->getAttribute('branch_id');

        return $subjectBranchId !== null ? (int) $subjectBranchId : $this->branchContext->id();
    }
}
