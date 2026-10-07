<?php

declare(strict_types=1);

namespace Database\Seeders;

use App\Enums\UserRole;
use App\Models\User;
use Illuminate\Database\Seeder;

/**
 * The owner's Super Admin login for the web admin panel. Branch Admin logins
 * are created by BranchSeeder (for the seeded branches) and afterwards by
 * the Super Admin from the admin panel's "Branch Admins" page.
 *
 * Deliberately does NOT use WithoutModelEvents — the HasUuid trait fills the
 * `uuid` column from a `creating` model event, so suppressing events here
 * would insert a user with no UUID and break every route-model binding and
 * API response that exposes it.
 */
class AdminUserSeeder extends Seeder
{
    public function run(): void
    {
        User::updateOrCreate(
            ['email' => env('SEED_ADMIN_EMAIL') ?: 'admin@trendingnailbar.com'],
            [
                'name' => env('SEED_ADMIN_NAME') ?: "Layb's (Super Admin)",
                'password' => env('SEED_ADMIN_PASSWORD') ?: 'TestPass123',
                'role' => UserRole::SuperAdmin->value,
                'branch_id' => null,
                'is_active' => true,
                'email_verified_at' => now(),
            ],
        );
    }
}
