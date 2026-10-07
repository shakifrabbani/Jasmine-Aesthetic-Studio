<?php

declare(strict_types=1);

namespace App\Policies;

use App\Models\MediaFolder;
use App\Models\User;

/** See PricingPlanPolicy's docblock — same reasoning, no roles system yet. */
class MediaFolderPolicy
{
    public function viewAny(User $user): bool
    {
        return true;
    }

    public function create(User $user): bool
    {
        return true;
    }

    public function update(User $user, ?MediaFolder $folder = null): bool
    {
        return true;
    }

    public function delete(User $user, ?MediaFolder $folder = null): bool
    {
        return true;
    }
}
