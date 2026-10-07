<?php

declare(strict_types=1);

namespace App\Policies;

use App\Models\BlogPost;
use App\Models\User;

/** See PricingPlanPolicy's docblock — same reasoning, no roles system yet. */
class BlogPostPolicy
{
    public function viewAny(User $user): bool
    {
        return true;
    }

    public function view(User $user, BlogPost $post): bool
    {
        return true;
    }

    public function create(User $user): bool
    {
        return true;
    }

    public function update(User $user, ?BlogPost $post = null): bool
    {
        return true;
    }

    public function delete(User $user, ?BlogPost $post = null): bool
    {
        return true;
    }

    public function restore(User $user, ?BlogPost $post = null): bool
    {
        return true;
    }
}
