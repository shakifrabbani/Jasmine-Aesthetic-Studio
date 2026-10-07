<?php

declare(strict_types=1);

namespace App\Policies;

use App\Models\Invoice;
use App\Models\User;

/** See BlogPostPolicy's docblock — same reasoning, no roles system yet. */
class InvoicePolicy
{
    public function viewAny(User $user): bool
    {
        return true;
    }

    public function view(User $user, Invoice $invoice): bool
    {
        return true;
    }

    public function create(User $user): bool
    {
        return true;
    }

    public function update(User $user, ?Invoice $invoice = null): bool
    {
        return true;
    }

    public function delete(User $user, ?Invoice $invoice = null): bool
    {
        return true;
    }

    public function restore(User $user, ?Invoice $invoice = null): bool
    {
        return true;
    }
}
