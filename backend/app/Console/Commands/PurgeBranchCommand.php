<?php

declare(strict_types=1);

namespace App\Console\Commands;

use App\Models\Branch;
use App\Models\Coupon;
use App\Models\User;
use App\Services\PublicContentService;
use Illuminate\Console\Command;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/**
 * Permanently removes a branch that only ever held test data, together with
 * everything recorded under it: sales (invoices, items, payments), bookings,
 * expenses, staff (and their schedules), the branch's own menu items and
 * price settings, its products (with their stock history), its admin/POS
 * logins (and their sessions) and its activity log.
 *
 * The admin panel deliberately refuses to delete a branch with history —
 * for a real branch that history is the books, and "deactivate" is the
 * answer. This is the operator's tool for the other case (a branch created
 * to try things out), so it isn't exposed in the UI.
 *
 *   php artisan branch:purge M00          dry run: shows what would be removed
 *   php artisan branch:purge M00 --force  removes it
 *
 * Customers are shared by every branch, so they're kept.
 */
class PurgeBranchCommand extends Command
{
    protected $signature = 'branch:purge
        {branch : Branch code (e.g. M00) or uuid}
        {--force : Delete for real — without it the command only reports what it would remove}';

    protected $description = 'Permanently delete a test branch and all of its data (dry run unless --force)';

    public function handle(): int
    {
        $key = (string) $this->argument('branch');
        $branch = Branch::query()->withTrashed()->where('code', $key)->orWhere('uuid', $key)->first();
        if (! $branch) {
            $this->error("No branch with code or uuid \"{$key}\".");

            return self::FAILURE;
        }

        if (Branch::query()->whereKeyNot($branch->getKey())->doesntExist()) {
            $this->error("{$branch->name} is the only branch — refusing to delete it.");

            return self::FAILURE;
        }

        $plan = $this->plan($branch->getKey());
        $this->line("Branch: {$branch->name} (code {$branch->code}, {$branch->status->value})");
        $this->table(['What', 'Rows'], collect($plan['counts'])->map(fn (int $n, string $what) => [$what, $n])->values()->all());

        if (! $this->option('force')) {
            $this->warn('Dry run — nothing was deleted. Re-run with --force to delete all of the above.');

            return self::SUCCESS;
        }

        DB::transaction(fn () => $this->purge($branch->getKey(), $plan));
        PublicContentService::forgetServicesCache();

        $this->info("Deleted {$branch->name} and all of its data.");

        return self::SUCCESS;
    }

    /** @return array{counts: array<string, int>, invoices: Collection, bookings: Collection, staff: Collection, services: Collection, users: Collection, products: Collection} */
    private function plan(int $branchId): array
    {
        $ids = fn (string $table) => DB::table($table)->where('branch_id', $branchId)->pluck('id');
        $invoices = $ids('invoices');
        $bookings = $ids('bookings');
        $staff = $ids('staff');
        $services = $ids('services');
        $users = $ids('users');
        $products = $ids('products');

        return [
            'invoices' => $invoices,
            'bookings' => $bookings,
            'staff' => $staff,
            'services' => $services,
            'users' => $users,
            'products' => $products,
            'counts' => [
                'invoices (sales)' => $invoices->count(),
                'invoice lines' => DB::table('invoice_items')->whereIn('invoice_id', $invoices)->count(),
                'payments' => DB::table('payments')->where('branch_id', $branchId)->orWhereIn('invoice_id', $invoices)->count(),
                'bookings' => $bookings->count(),
                'expenses' => DB::table('expenses')->where('branch_id', $branchId)->count(),
                'staff' => $staff->count(),
                'branch-only services/deals' => $services->count(),
                'menu price/visibility settings' => DB::table('branch_service_settings')->where('branch_id', $branchId)->count(),
                'products' => $products->count(),
                'logins (branch admin / POS)' => $users->count(),
                'activity log entries' => DB::table('activity_logs')->where('branch_id', $branchId)->count(),
            ],
        ];
    }

    private function purge(int $branchId, array $plan): void
    {
        // Money first (payments and lines hang off invoices), then what the
        // invoices and bookings point at, children before parents throughout.
        // The branch's payroll first: it points at its staff, sales and expenses.
        $payrolls = DB::table('payrolls')->where('branch_id', $branchId)->pluck('id');
        DB::table('commission_entries')->whereIn('payroll_id', $payrolls)->delete();
        DB::table('payroll_payments')->where('branch_id', $branchId)->delete();
        DB::table('payroll_advance_recoveries')->whereIn('payroll_id', $payrolls)->delete();
        DB::table('payroll_items')->whereIn('payroll_id', $payrolls)->delete();
        DB::table('payroll_adjustments')->where('branch_id', $branchId)->delete();
        DB::table('salary_advances')->where('branch_id', $branchId)->delete();
        DB::table('payrolls')->where('branch_id', $branchId)->delete();
        $profiles = DB::table('staff_salary_profiles')->where('branch_id', $branchId)->pluck('id');
        DB::table('staff_salary_profile_service')->whereIn('staff_salary_profile_id', $profiles)->delete();
        DB::table('staff_salary_profiles')->where('branch_id', $branchId)->delete();

        DB::table('payments')->where('branch_id', $branchId)->orWhereIn('invoice_id', $plan['invoices'])->delete();
        // Coupon uses on its bills go with them, and the coupons' use counts follow (end of purge).
        DB::table('coupon_redemptions')->where('branch_id', $branchId)->orWhereIn('invoice_id', $plan['invoices'])->delete();
        DB::table('invoice_items')->whereIn('invoice_id', $plan['invoices'])->delete();
        DB::table('bookings')->where('branch_id', $branchId)->delete();
        DB::table('invoices')->where('branch_id', $branchId)->delete();
        DB::table('expenses')->where('branch_id', $branchId)->delete();
        // Its counters' cash register (sessions are referenced by the
        // payments, bills and expenses above, so they go after them).
        $sessions = DB::table('cash_sessions')->where('branch_id', $branchId)->pluck('id');
        DB::table('cash_movements')->whereIn('cash_session_id', $sessions)->delete();
        DB::table('cash_session_events')->whereIn('cash_session_id', $sessions)->delete();
        DB::table('cash_sessions')->whereIn('id', $sessions)->delete();
        DB::table('pos_counters')->where('branch_id', $branchId)->delete();

        foreach (['staff_working_hours', 'staff_attendances', 'staff_leaves', 'staff_service'] as $table) {
            DB::table($table)->whereIn('staff_id', $plan['staff'])->delete();
        }
        DB::table('staff')->where('branch_id', $branchId)->delete();

        // The branch's own menu items: their links elsewhere, then the items.
        DB::table('invoice_items')->whereIn('service_id', $plan['services'])->update(['service_id' => null]);
        foreach (['branch_service_settings', 'staff_service', 'offer_service', 'coupon_service'] as $table) {
            DB::table($table)->whereIn('service_id', $plan['services'])->delete();
        }
        DB::table('services')->where('branch_id', $branchId)->delete();
        DB::table('branch_service_settings')->where('branch_id', $branchId)->delete();

        // Its products: the bills that sold them went above, so only their stock history is left.
        DB::table('product_stock_movements')->where('branch_id', $branchId)->delete();
        DB::table('products')->where('branch_id', $branchId)->delete();

        // Its logins and their sessions (other tables' created_by columns null themselves).
        DB::table('personal_access_tokens')->where('tokenable_type', User::class)->whereIn('tokenable_id', $plan['users'])->delete();
        DB::table('users')->whereIn('id', $plan['users'])->delete();

        DB::table('activity_logs')->where('branch_id', $branchId)->delete();
        Coupon::forgetBranches([$branchId]);
        DB::table('branches')->where('id', $branchId)->delete();

        Coupon::resyncUsageCounts();
    }
}
