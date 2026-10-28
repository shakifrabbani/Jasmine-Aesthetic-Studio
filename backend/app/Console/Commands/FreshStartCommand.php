<?php

declare(strict_types=1);

namespace App\Console\Commands;

use App\Models\Branch;
use App\Models\Coupon;
use App\Models\User;
use App\Services\PublicContentService;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

/**
 * Hands the system to a new salon with nothing of the old tryout left in it,
 * except the menu and the website.
 *
 * Removed: every sale, payment, appointment, expense, review submission and
 * customer (except those behind a published testimonial), every product with
 * its stock history (a product belongs to a branch), all staff with their
 * schedules and attendance, the activity feed, every login except the Super
 * Admin(s) and any --keep-user, and every branch except the one to keep.
 *
 * Kept: ALL services and deals — those that belonged to a branch being removed
 * are moved onto the salon menu, not deleted — plus categories and their
 * pictures, the whole website (CMS, gallery, testimonials, plans, offers,
 * coupons, settings, SEO, media), and the kept branch with its menu settings.
 *
 *   php artisan salon:fresh-start --keep-branch=MAIN             dry run: what goes, what stays
 *   php artisan salon:fresh-start --keep-branch=MAIN --force     do it
 *   php artisan salon:fresh-start --keep-branch=MAIN --keep-user=owner@salon.com --force
 *
 * With several branches --keep-branch is required: which one survives is
 * never guessed.
 *
 * Irreversible: take a database backup first.
 */
class FreshStartCommand extends Command
{
    /** Wiped completely, children before parents. */
    private const array WIPE = [
        'commission_entries' => 'commission payouts',
        'payroll_payments' => 'salary payments',
        'payroll_advance_recoveries' => 'advance recoveries',
        'payroll_items' => 'payslip lines',
        'payroll_adjustments' => 'bonuses & deductions',
        'salary_advances' => 'salary advances',
        'payrolls' => 'payrolls',
        'staff_salary_profile_service' => 'salary profile ↔ service links',
        'staff_salary_profiles' => 'salary profiles',
        'payments' => 'payments',
        'invoice_items' => 'invoice lines',
        'invoices' => 'invoices (sales)',
        'product_stock_movements' => 'stock history',
        'products' => 'products',
        'bookings' => 'appointments / bookings',
        'reviews' => 'review submissions',
        'coupon_redemptions' => 'coupon redemptions',
        'expenses' => 'expenses',
        'cash_movements' => 'counter cash in / out',
        'cash_session_events' => 'counter session history',
        'cash_sessions' => 'counter sessions (Day Open / Close)',
        'staff_attendances' => 'staff attendance',
        'staff_leaves' => 'staff leave',
        'staff_working_hours' => 'staff schedules',
        'staff_service' => 'staff ↔ service links',
        'staff' => 'staff',
        'activity_logs' => 'activity feed',
    ];

    protected $signature = 'salon:fresh-start
        {--keep-branch= : Code of the branch to keep (default: the first active branch)}
        {--keep-user=* : Email of a login to keep besides every Super Admin (repeatable)}
        {--force : Do it for real — without it the command only reports}';

    protected $description = 'Remove all test data, extra branches, staff and logins; keep services, deals, categories and the website (dry run unless --force)';

    public function handle(): int
    {
        // `--keep-branch=none` removes every branch: the app supports that
        // state ("No active branch exists yet. Create a branch first.").
        $keepNone = strtolower((string) $this->option('keep-branch')) === 'none';
        $keepBranch = $keepNone ? null : $this->branchToKeep();
        if (! $keepNone && ! $keepBranch) {
            $this->error('No branch to keep (see above) — nothing was changed.');

            return self::FAILURE;
        }

        $emails = array_map('strtolower', array_filter((array) $this->option('keep-user')));
        $keptUsers = User::query()
            ->where(fn ($query) => $query->where('role', 'super_admin')->orWhereIn(DB::raw('LOWER(email)'), $emails))
            ->get(['id', 'email', 'role', 'branch_id']);

        $unknown = array_diff($emails, $keptUsers->pluck('email')->map(fn ($email) => strtolower($email))->all());
        if ($unknown !== []) {
            $this->error('No login with email: '.implode(', ', $unknown));

            return self::FAILURE;
        }
        if ($keptUsers->where('role', 'super_admin')->isEmpty()) {
            $this->error('There is no Super Admin to keep — refusing to leave the system without one.');

            return self::FAILURE;
        }

        if ($keepNone && $keptUsers->where('role', '!=', 'super_admin')->isNotEmpty()) {
            $this->error('A Branch Admin or POS login can\'t be kept with no branch left: '
                .$keptUsers->where('role', '!=', 'super_admin')->pluck('email')->implode(', '));

            return self::FAILURE;
        }

        $dropBranchIds = DB::table('branches')
            ->when($keepBranch, fn ($query) => $query->where('id', '!=', $keepBranch->id))
            ->pluck('id');
        $movedServices = DB::table('services')->whereIn('branch_id', $dropBranchIds)->count();
        $customers = $this->customersToWipe();
        $dropUsers = DB::table('users')->whereNotIn('id', $keptUsers->pluck('id'))->get(['email', 'role']);

        $this->line($keepBranch
            ? "Keeping branch: {$keepBranch->name} (code {$keepBranch->code})"
            : 'Keeping branch: none — the Super Admin creates the first branch.');
        $this->line('Keeping logins: '.$keptUsers->map(fn ($user) => "{$user->email} ({$user->role->value})")->implode(', '));
        $this->newLine();

        $rows = collect(self::WIPE)->map(fn (string $label, string $table) => ['remove', $label, DB::table($table)->count()])->values();
        $rows->push(['remove', 'customers', $customers->count()]);
        $rows->push(['remove', 'logins', $dropUsers->count()]);
        $rows->push(['remove', $keepBranch ? 'other branches' : 'branches', $dropBranchIds->count()]);
        $rows->push(['move to salon menu', 'services/deals of those branches', $movedServices]);
        foreach (['services' => 'services & deals', 'categories' => 'categories', 'hero_slides' => 'hero slides', 'galleries' => 'gallery', 'testimonials' => 'testimonials', 'pricing_plans' => 'membership plans'] as $table => $label) {
            $rows->push(['keep', $label, DB::table($table)->count()]);
        }
        $this->table(['', 'What', 'Rows'], $rows->all());

        if ($dropUsers->isNotEmpty()) {
            $this->line('Logins removed: '.$dropUsers->map(fn ($user) => "{$user->email} ({$user->role})")->implode(', '));
        }

        if (! $this->option('force')) {
            $this->warn('Dry run — nothing was changed. Re-run with --force to apply (take a database backup first).');

            return self::SUCCESS;
        }

        // Their photo files go too, once the rows are safely gone.
        $staffPhotos = DB::table('staff')->whereNotNull('photo_path')->pluck('photo_path');

        DB::transaction(function () use ($keepBranch, $keptUsers, $dropBranchIds, $customers): void {
            // The menu survives: items only a removed branch offered join the salon menu.
            DB::table('services')->whereIn('branch_id', $dropBranchIds)->update(['branch_id' => null]);

            foreach (array_keys(self::WIPE) as $table) {
                DB::table($table)->delete();
            }
            DB::table('customers')->whereIn('id', $customers)->delete();
            // The coupons are kept; their use counts go back to match the (now no) uses.
            Coupon::resyncUsageCounts();

            // A kept login that sat on a removed branch moves to the kept one.
            if ($keepBranch) {
                DB::table('users')->whereIn('id', $keptUsers->pluck('id'))->whereIn('branch_id', $dropBranchIds)->update(['branch_id' => $keepBranch->id]);
            }

            $dropUserIds = DB::table('users')->whereNotIn('id', $keptUsers->pluck('id'))->pluck('id');
            DB::table('personal_access_tokens')->where('tokenable_type', User::class)->whereIn('tokenable_id', $dropUserIds)->delete();
            DB::table('users')->whereIn('id', $dropUserIds)->delete();

            DB::table('branch_service_settings')->whereIn('branch_id', $dropBranchIds)->delete();
            DB::table('pos_counters')->whereIn('branch_id', $dropBranchIds)->delete();
            Coupon::forgetBranches($dropBranchIds->all());
            DB::table('branches')->whereIn('id', $dropBranchIds)->delete();
        });

        $staffPhotos->each(fn (string $path) => Storage::disk('public')->delete($path));

        DB::table('cache')->delete();
        DB::table('cache_locks')->delete();
        Cache::flush();
        PublicContentService::forgetServicesCache();

        $this->info('Fresh start done — the menu and website are kept, everything else is empty.');

        return self::SUCCESS;
    }

    /**
     * Which branch survives is never guessed: with more than one branch the
     * operator must name it, because the other(s) are deleted for good.
     */
    private function branchToKeep(): ?Branch
    {
        $code = (string) $this->option('keep-branch');

        if ($code !== '') {
            return Branch::query()->where('code', $code)->first();
        }

        $branches = Branch::query()->withTrashed()->get(['code', 'name']);

        if ($branches->count() > 1) {
            $this->error('There is more than one branch — say which one to keep with --keep-branch=CODE (or --keep-branch=none to remove them all). Codes: '
                .$branches->map(fn (Branch $branch) => "{$branch->code} ({$branch->name})")->implode(', '));

            return null;
        }

        return Branch::query()->first();
    }

    /** Every customer except those behind a testimonial (website content). */
    private function customersToWipe()
    {
        return DB::table('customers')
            ->whereNotIn('id', DB::table('testimonials')->whereNotNull('customer_id')->select('customer_id'))
            ->pluck('id');
    }
}
