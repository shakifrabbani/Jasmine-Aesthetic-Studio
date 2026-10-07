<?php

declare(strict_types=1);

namespace App\Policies;

use App\Models\Media;
use App\Models\User;

/** See PricingPlanPolicy's docblock — same reasoning, no roles system yet. */
class MediaPolicy
{
    public function viewAny(User $user): bool
    {
        return true;
    }

    public function view(User $user, Media $media): bool
    {
        return true;
    }

    public function create(User $user): bool
    {
        return true;
    }

    public function update(User $user, ?Media $media = null): bool
    {
        return true;
    }

    public function delete(User $user, ?Media $media = null): bool
    {
        return true;
    }

    public function restore(User $user, ?Media $media = null): bool
    {
        return true;
    }
}
