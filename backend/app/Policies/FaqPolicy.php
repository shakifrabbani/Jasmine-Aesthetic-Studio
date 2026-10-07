<?php

declare(strict_types=1);

namespace App\Policies;

use App\Models\Faq;
use App\Models\User;

/** See PricingPlanPolicy's docblock — same reasoning, no roles system yet. */
class FaqPolicy
{
    public function viewAny(User $user): bool
    {
        return true;
    }

    public function view(User $user, Faq $faq): bool
    {
        return true;
    }

    public function create(User $user): bool
    {
        return true;
    }

    public function update(User $user, ?Faq $faq = null): bool
    {
        return true;
    }

    public function delete(User $user, ?Faq $faq = null): bool
    {
        return true;
    }

    public function restore(User $user, ?Faq $faq = null): bool
    {
        return true;
    }
}
