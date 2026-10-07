<?php

declare(strict_types=1);

namespace App\Policies;

use App\Models\Expense;
use App\Models\User;

/** See BlogPostPolicy's docblock — same reasoning, no roles system yet. */
class ExpensePolicy
{
    public function viewAny(User $user): bool
    {
        return true;
    }

    public function view(User $user, Expense $expense): bool
    {
        return true;
    }

    public function create(User $user): bool
    {
        return true;
    }

    public function update(User $user, ?Expense $expense = null): bool
    {
        return true;
    }

    public function delete(User $user, ?Expense $expense = null): bool
    {
        return true;
    }

    public function restore(User $user, ?Expense $expense = null): bool
    {
        return true;
    }
}
