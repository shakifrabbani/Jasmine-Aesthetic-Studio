<?php

declare(strict_types=1);

namespace App\Enums;

/**
 * Three tiers — one salon brand with several branches, not a multi-tenant SaaS:
 *
 * - SuperAdmin: the owner. Web admin panel. Runs the shared website/CMS and
 *   service catalogue, creates branches and their Branch Admins, and sees
 *   (and acts on) every branch's data.
 * - BranchAdmin: manages exactly one branch from the web admin panel — its
 *   staff, appointments, sales, expenses, reports and branch details — and
 *   issues that branch's POS logins.
 * - PosUser: a POS login, created by the Branch Admin. Signs the branch's
 *   desktop till in once; it stays signed in until the login is changed or
 *   switched off. It can't open the web admin panel.
 *
 * Branch Admins and POS logins are pinned to their own branch server-side
 * (see BranchContext / ResolveBranchContext) — they can never read or write
 * another branch's staff, appointments, sales or expenses.
 */
enum UserRole: string
{
    case SuperAdmin = 'super_admin';
    case BranchAdmin = 'branch_admin';
    case PosUser = 'pos_user';

    public function label(): string
    {
        return match ($this) {
            self::SuperAdmin => 'Super Admin',
            self::BranchAdmin => 'Branch Admin',
            self::PosUser => 'POS Login',
        };
    }

    /** Every role but the owner belongs to exactly one branch. */
    public function isBranchBound(): bool
    {
        return $this !== self::SuperAdmin;
    }

    /** @return string[] */
    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }
}
