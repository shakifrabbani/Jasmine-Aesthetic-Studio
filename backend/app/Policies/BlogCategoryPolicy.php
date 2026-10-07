<?php

declare(strict_types=1);

namespace App\Policies;

use App\Models\BlogCategory;
use App\Models\User;

/** See PricingPlanPolicy's docblock — same reasoning, no roles system yet. */
class BlogCategoryPolicy
{
    public function viewAny(User $user): bool
    {
        return true;
    }

    public function view(User $user, BlogCategory $category): bool
    {
        return true;
    }

    public function create(User $user): bool
    {
        return true;
    }

    public function update(User $user, ?BlogCategory $category = null): bool
    {
        return true;
    }

    public function delete(User $user, ?BlogCategory $category = null): bool
    {
        return true;
    }

    public function restore(User $user, ?BlogCategory $category = null): bool
    {
        return true;
    }
}
