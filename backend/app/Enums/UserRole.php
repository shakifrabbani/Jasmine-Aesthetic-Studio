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
 * - ClinicStaff: someone at the skin clinic (doctor, receptionist…). Web admin
 *   panel, skin clinic tab only — see ClinicAccess. Has no branch and is kept
 *   out of every studio endpoint by ResolveBranchContext.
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
    case ClinicStaff = 'clinic_staff';

    public function label(): string
    {
        return match ($this) {
            self::SuperAdmin => 'Super Admin',
            self::BranchAdmin => 'Branch Admin',
            self::PosUser => 'POS Login',
            self::ClinicStaff => 'Clinic Staff',
        };
    }

    /** Branch Admins and POS logins belong to exactly one branch. */
    public function isBranchBound(): bool
    {
        return $this === self::BranchAdmin || $this === self::PosUser;
    }

    /**
     * The studio's own roles: what its user management may hand out. Clinic
     * accounts are managed from the skin clinic.
     *
     * @return string[]
     */
    public static function values(): array
    {
        return [self::SuperAdmin->value, self::BranchAdmin->value, self::PosUser->value];
    }
}
