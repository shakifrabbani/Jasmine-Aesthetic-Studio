<?php

declare(strict_types=1);

namespace Database\Seeders;

use App\Enums\BranchStatus;
use App\Enums\UserRole;
use App\Models\Branch;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Str;

/**
 * The starting branches and one Branch Admin login per branch.
 *
 * Configure the real branches with SEED_BRANCHES before the first seed —
 * semicolon-separated "CODE|Name|City" entries, e.g.
 *
 *   SEED_BRANCHES="GUL|Gulberg Branch|Lahore;DHA|DHA Branch|Lahore"
 *
 * The CODE prefixes every invoice that branch issues (GUL-2026-00001) and
 * can't be changed afterwards, so pick it deliberately. Names, cities,
 * contact details and opening hours can all be edited later from the admin
 * panel's Branches page, and more branches added there at any time.
 *
 * Each branch gets a Branch Admin login: {code}@{SEED_BRANCH_ADMIN_DOMAIN}
 * (e.g. gul@trendingnailbar.com) with SEED_BRANCH_ADMIN_PASSWORD — change
 * these from the admin panel's "Branch Admins" page before handing a till
 * over to a branch.
 *
 * Idempotent by branch code / admin email: safe to re-run.
 */
class BranchSeeder extends Seeder
{
    private const string DEFAULT_BRANCHES = 'MAIN|Main Branch|;CITY|City Branch|';

    public function run(): void
    {
        $domain = env('SEED_BRANCH_ADMIN_DOMAIN') ?: 'trendingnailbar.com';
        $password = env('SEED_BRANCH_ADMIN_PASSWORD') ?: 'BranchPass123';
        $posPassword = env('SEED_POS_PASSWORD') ?: 'PosPass123';

        foreach ($this->branchDefinitions() as $order => [$code, $name, $city]) {
            $branch = Branch::withTrashed()->firstOrNew(['code' => $code]);

            if (! $branch->exists) {
                $branch->fill([
                    'name' => $name,
                    'slug' => $this->uniqueSlug($name),
                    'city' => $city ?: null,
                    'status' => BranchStatus::Active->value,
                    'display_order' => $order,
                ])->save();
            }

            User::query()->firstOrCreate(
                ['email' => Str::lower($code).'@'.$domain],
                [
                    'name' => "{$name} Admin",
                    'password' => $password,
                    'role' => UserRole::BranchAdmin->value,
                    'branch_id' => $branch->id,
                    'is_active' => true,
                    'email_verified_at' => now(),
                ],
            );

            // One POS login per branch so its till can be signed in straight
            // away; the Branch Admin adds more (or replaces it) from the
            // admin panel -> POS Logins.
            User::query()->firstOrCreate(
                ['email' => Str::lower($code).'.pos@'.$domain],
                [
                    'name' => "{$name} Till",
                    'password' => $posPassword,
                    'role' => UserRole::PosUser->value,
                    'branch_id' => $branch->id,
                    'is_active' => true,
                    'email_verified_at' => now(),
                ],
            );
        }

        $this->command?->info('Branches seeded: '.Branch::query()->count().'. Branch admin logins: {code}@'.$domain.', POS logins: {code}.pos@'.$domain.'.');
    }

    /** @return array<int, array{0: string, 1: string, 2: string}> */
    private function branchDefinitions(): array
    {
        $raw = (string) (env('SEED_BRANCHES') ?: self::DEFAULT_BRANCHES);

        return collect(explode(';', $raw))
            ->map(fn (string $entry) => array_map('trim', explode('|', $entry)) + [0 => '', 1 => '', 2 => ''])
            ->filter(fn (array $parts) => $parts[0] !== '' && $parts[1] !== '')
            ->map(fn (array $parts) => [Str::upper(preg_replace('/[^A-Za-z0-9]/', '', $parts[0])), $parts[1], $parts[2] ?? ''])
            ->values()
            ->all();
    }

    private function uniqueSlug(string $name): string
    {
        $base = Str::slug($name) ?: 'branch';
        $slug = $base;
        $suffix = 2;

        while (Branch::withTrashed()->where('slug', $slug)->exists()) {
            $slug = "{$base}-{$suffix}";
            $suffix++;
        }

        return $slug;
    }
}
