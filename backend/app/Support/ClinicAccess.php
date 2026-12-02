<?php

declare(strict_types=1);

namespace App\Support;

use App\Enums\UserRole;
use App\Models\User;

/**
 * Who may see and change what in the skin clinic. The Super Admin and a
 * clinic admin may do everything; the other clinic roles get the modules
 * their job needs. Enforced by the API on every request — the admin panel
 * reads the same list to decide what to show.
 *
 * A studio POS login the Super Admin has allowed the clinic (users.pos_clinic)
 * is the shared counter: it bills, finds and adds patients and runs the day's
 * appointments in the desktop app, and sees nothing medical.
 */
final class ClinicAccess
{
    public const array ROLES = [
        'admin' => 'Clinic Admin',
        'doctor' => 'Doctor',
        'receptionist' => 'Receptionist',
        'pharmacist' => 'Pharmacist',
    ];

    public const array MODULES = [
        'dashboard', 'patients', 'appointments', 'consultations', 'assessments', 'sessions', 'photos', 'follow-ups',
        'treatments', 'packages', 'products', 'billing', 'staff', 'expenses', 'reports', 'notifications',
        'users', 'settings', 'audit', 'website',
    ];

    /** Modules holding medical details. */
    private const array CLINICAL = ['consultations', 'assessments', 'sessions', 'photos'];

    /** role => module => 'view' | 'manage'. */
    private const array MATRIX = [
        'doctor' => [
            'dashboard' => 'view', 'patients' => 'manage', 'appointments' => 'manage', 'consultations' => 'manage',
            'assessments' => 'manage', 'sessions' => 'manage', 'photos' => 'manage', 'follow-ups' => 'manage',
            'treatments' => 'view', 'packages' => 'view', 'products' => 'view', 'staff' => 'view', 'notifications' => 'manage',
        ],
        'receptionist' => [
            'dashboard' => 'view', 'patients' => 'manage', 'appointments' => 'manage', 'follow-ups' => 'manage',
            'treatments' => 'view', 'packages' => 'manage', 'products' => 'view', 'billing' => 'manage', 'staff' => 'view',
            'notifications' => 'manage',
        ],
        // The shared counter (a POS login with pos_clinic), in the desktop app.
        'counter' => [
            'patients' => 'manage', 'appointments' => 'manage', 'billing' => 'manage',
            'treatments' => 'view', 'packages' => 'view', 'products' => 'view', 'staff' => 'view',
        ],
        'pharmacist' => [
            'dashboard' => 'view', 'patients' => 'view', 'products' => 'manage', 'billing' => 'manage',
            'treatments' => 'view', 'packages' => 'view', 'notifications' => 'manage',
        ],
    ];

    public static function isMember(?User $user): bool
    {
        return $user !== null && ($user->isSuperAdmin() || $user->role === UserRole::ClinicStaff || self::isCounter($user));
    }

    /** A studio POS login that may also bill the clinic. */
    public static function isCounter(?User $user): bool
    {
        return $user !== null && $user->role === UserRole::PosUser && $user->pos_clinic && $user->is_active;
    }

    /** The key into the permission matrix: a clinic role, or 'counter' for a POS login. */
    public static function roleOf(User $user): ?string
    {
        return self::isCounter($user) ? 'counter' : $user->clinic_role;
    }

    public static function isAdmin(?User $user): bool
    {
        return $user !== null && ($user->isSuperAdmin() || ($user->role === UserRole::ClinicStaff && $user->clinic_role === 'admin'));
    }

    public static function can(?User $user, string $module, string $ability = 'view'): bool
    {
        if (! self::isMember($user)) {
            return false;
        }

        if (self::isAdmin($user)) {
            return true;
        }

        $granted = self::MATRIX[self::roleOf($user)][$module] ?? null;

        return $granted === 'manage' || ($granted === 'view' && $ability === 'view');
    }

    /** May this account read medical history and other clinical details? */
    public static function seesClinical(?User $user): bool
    {
        return self::can($user, self::CLINICAL[0]);
    }

    /** @return array<string, 'view'|'manage'> */
    public static function permissions(?User $user): array
    {
        $granted = [];
        foreach (self::MODULES as $module) {
            if (self::can($user, $module, 'manage')) {
                $granted[$module] = 'manage';
            } elseif (self::can($user, $module)) {
                $granted[$module] = 'view';
            }
        }

        return $granted;
    }
}
