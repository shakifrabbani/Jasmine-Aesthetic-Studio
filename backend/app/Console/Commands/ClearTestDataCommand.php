<?php

declare(strict_types=1);

namespace App\Console\Commands;

use App\Models\Coupon;
use App\Services\PublicContentService;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

/**
 * Wipes everything that happened while the salon was being tried out — sales,
 * payments, appointments, customers, expenses, attendance, review submissions,
 * the activity feed — so every dashboard starts from zero for go-live. Re-run
 * it after any later round of testing.
 *
 * Products sold at the tryout go back on the shelf (their sale and void rows
 * leave the stock history; restocks and corrections stay).
 *
 * Kept, untouched: the menu (services, deals, categories), products and their
 * stock, branches and their menu settings, staff and their schedules, every
 * login, the whole website
 * (CMS pages, gallery, plans, settings, SEO), coupons/offers, and customers who
 * have a published testimonial (the testimonial is website content, and
 * deleting its customer would cascade it away).
 *
 *   php artisan data:clear-test          dry run: what would be wiped / kept
 *   php artisan data:clear-test --force  wipe it
 *
 * Invoice numbers restart at 00001 per branch afterwards (they continue from
 * the highest existing number).
 */
class ClearTestDataCommand extends Command
{
    /** Wiped completely, in a foreign-key-safe order (children first). */
    private const array WIPE = [
        'payments' => 'payments',
        'invoice_items' => 'invoice lines',
        'invoices' => 'invoices (sales)',
        'bookings' => 'appointments / bookings',
        'reviews' => 'review submissions',
        'coupon_redemptions' => 'coupon redemptions',
        'expenses' => 'expenses',
        'cash_movements' => 'counter cash in / out',
        'cash_session_events' => 'counter session history',
        'cash_sessions' => 'counter sessions (Day Open / Close)',
        'staff_attendances' => 'staff attendance',
        'staff_leaves' => 'staff leave',
        'activity_logs' => 'activity feed',
    ];

    /** Reported so the operator sees nothing they care about is in the blast radius. */
    private const array KEEP = [
        'services' => 'services & deals',
        'products' => 'products',
        'categories' => 'categories',
        'branches' => 'branches',
        'staff' => 'staff',
        'users' => 'logins (admins, POS)',
        'pricing_plans' => 'membership plans',
        'hero_slides' => 'hero slides',
        'galleries' => 'gallery',
        'testimonials' => 'testimonials',
    ];

    protected $signature = 'data:clear-test {--force : Wipe for real — without it the command only reports}';

    protected $description = 'Wipe all test activity (sales, bookings, customers, expenses…) and keep the menu, branches, staff, logins and website';

    public function handle(): int
    {
        $customers = $this->customersToWipe();

        $rows = collect(self::WIPE)->map(fn (string $label, string $table) => ['wipe', $label, DB::table($table)->count()]);
        $rows->splice(4, 0, [['wipe', 'customers', $customers->count()]]);
        $rows = $rows->merge(collect(self::KEEP)->map(fn (string $label, string $table) => ['keep', $label, DB::table($table)->count()]));
        $this->table(['', 'What', 'Rows'], $rows->values()->all());

        if (! $this->option('force')) {
            $this->warn('Dry run — nothing was deleted. Re-run with --force to wipe the rows marked "wipe".');

            return self::SUCCESS;
        }

        DB::transaction(function () use ($customers): void {
            $this->returnSoldStock();

            foreach (array_keys(self::WIPE) as $table) {
                DB::table($table)->delete();
            }
            DB::table('customers')->whereIn('id', $customers)->delete();
            // The coupons are kept; their use counts go back to match the (now no) uses.
            Coupon::resyncUsageCounts();
        });

        // Stale cached figures/menus and the old database-store rows.
        DB::table('cache')->delete();
        DB::table('cache_locks')->delete();
        Cache::flush();
        PublicContentService::forgetServicesCache();

        $this->info('Test data cleared — dashboards start from zero.');

        return self::SUCCESS;
    }

    /**
     * What the tryout sold goes back on the shelf: per product, the net of its
     * sale and void rows is added back, and those rows are dropped with the
     * bills they belonged to. Restocks, corrections and opening stock stay.
     */
    private function returnSoldStock(): void
    {
        $net = DB::table('product_stock_movements')
            ->whereIn('type', ['sale', 'void'])
            ->groupBy('product_id')
            ->selectRaw('product_id, SUM(quantity_change) as net')
            ->pluck('net', 'product_id');

        foreach ($net as $productId => $change) {
            if ((int) $change < 0) {
                DB::table('products')->where('id', $productId)->increment('stock_quantity', -(int) $change);
            }
        }

        DB::table('product_stock_movements')->whereIn('type', ['sale', 'void'])->delete();
    }

    /** Every customer except those behind a testimonial (website content). */
    private function customersToWipe()
    {
        return DB::table('customers')
            ->whereNotIn('id', DB::table('testimonials')->whereNotNull('customer_id')->select('customer_id'))
            ->pluck('id');
    }
}
