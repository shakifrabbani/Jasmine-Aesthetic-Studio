<?php

declare(strict_types=1);

namespace Database\Seeders;

use App\Enums\BookingStatus;
use App\Enums\ExpenseCategory;
use App\Enums\InvoicePaymentStatus;
use App\Enums\InvoiceSource;
use App\Enums\PaymentMethod;
use App\Enums\PaymentTransactionStatus;
use App\Models\Booking;
use App\Models\Branch;
use App\Models\Expense;
use App\Models\Invoice;
use App\Models\InvoiceItem;
use App\Models\Payment;
use App\Models\Scopes\BranchScope;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Demo-only money for every branch, shaped like the real thing:
 *
 * - every completed visit in the last 90 days was rung up at its branch's
 *   POS — one paid invoice per booking, numbered per branch per year
 *   ({CODE}-{year}-{seq}), paid the same day;
 * - a few admin-raised invoices are left unpaid/part-paid, so "outstanding"
 *   has something in it;
 * - six months of branch expenses (rent, salaries, supplies, ...).
 *
 * Safe to re-run — truncates its own tables first. Needs DemoDataSeeder's
 * bookings. Builds totals by hand (seeders bypass the service layer) but
 * keeps subtotal/discount/total/paid_amount consistent.
 */
class FinanceSeeder extends Seeder
{
    /** PKR ranges per expense category, per branch per month. */
    private const array EXPENSES = [
        ExpenseCategory::Rent->value => [['Monthly branch rent'], 70000, 110000],
        ExpenseCategory::Salaries->value => [['Staff salaries — payroll run'], 140000, 190000],
        ExpenseCategory::Utilities->value => [['Electricity bill', 'Gas & water bill', 'Internet & phone'], 8000, 30000],
        ExpenseCategory::Products->value => [['Gel polish restock', 'Acrylic powder & liquid', 'Nail tips & forms', 'Nail art supplies'], 15000, 45000],
        ExpenseCategory::Marketing->value => [['Instagram ad campaign', 'Influencer collaboration'], 10000, 35000],
        ExpenseCategory::Maintenance->value => [['UV/LED lamp servicing', 'Pedicure chair maintenance', 'AC maintenance'], 5000, 20000],
        ExpenseCategory::Other->value => [['Miscellaneous supplies', 'Sterilisation consumables'], 2000, 10000],
    ];

    public function run(): void
    {
        $this->truncateTables();

        $admin = User::query()->where('role', 'super_admin')->first();
        $branches = Branch::query()->ordered()->get();

        if ($branches->isEmpty() || ! Booking::withoutGlobalScope(BranchScope::class)->exists()) {
            $this->command?->warn('FinanceSeeder skipped: run BranchSeeder, PriceGuideServicesSeeder and DemoDataSeeder first.');

            return;
        }

        foreach ($branches as $branch) {
            $this->seedExpenses($branch, $admin);
            $this->seedPosSales($branch, $admin);
        }
    }

    private function seedExpenses(Branch $branch, ?User $admin): void
    {
        foreach (range(0, 5) as $monthOffset) {
            $month = Carbon::now()->subMonths($monthOffset);
            $lastDay = $monthOffset === 0 ? max(1, now()->day) : 27;

            foreach (self::EXPENSES as $category => [$titles, $min, $max]) {
                $always = in_array($category, [ExpenseCategory::Rent->value, ExpenseCategory::Salaries->value], true);
                if (! $always && random_int(1, 100) > 70) {
                    continue;
                }

                // Rent on the 1st, payroll at month end (so the current month
                // has no payroll yet), everything else spread through it.
                $date = match ($category) {
                    ExpenseCategory::Rent->value => $month->copy()->startOfMonth(),
                    ExpenseCategory::Salaries->value => $month->copy()->endOfMonth()->startOfDay(),
                    default => $month->copy()->setDay(random_int(1, min(27, $lastDay))),
                };
                if ($date->isFuture()) {
                    continue;
                }

                Expense::query()->create([
                    'branch_id' => $branch->id,
                    'title' => $titles[array_rand($titles)],
                    'category' => $category,
                    'amount' => random_int((int) ($min / 100), (int) ($max / 100)) * 100,
                    'date' => $date,
                    'payment_method' => collect(PaymentMethod::values())->random(),
                    'description' => null,
                    'created_by' => $admin?->id,
                ]);
            }
        }
    }

    private function seedPosSales(Branch $branch, ?User $admin): void
    {
        DB::transaction(function () use ($branch, $admin): void {
            $sequences = [];
            $methods = ['cash', 'cash', 'cash', 'card', 'card', 'online', 'bank_transfer'];

            $bookings = Booking::withoutGlobalScope(BranchScope::class)
                ->with('service:id,name')
                ->where('branch_id', $branch->id)
                ->where('status', BookingStatus::Completed->value)
                ->where('scheduled_at', '>=', Carbon::now()->subDays(90)->startOfDay())
                ->where('scheduled_at', '<=', Carbon::now())
                ->orderBy('scheduled_at')
                ->get();

            foreach ($bookings as $booking) {
                $day = $booking->scheduled_at;
                $year = (int) $day->format('Y');
                $sequences[$year] = ($sequences[$year] ?? 0) + 1;
                $amount = (float) $booking->price;
                $method = $methods[array_rand($methods)];

                $invoice = Invoice::query()->create([
                    'branch_id' => $branch->id,
                    'invoice_number' => sprintf('%s-%d-%05d', $branch->code, $year, $sequences[$year]),
                    'customer_id' => $booking->customer_id,
                    'booking_id' => $booking->id,
                    'source' => InvoiceSource::Kiosk->value,
                    'issue_date' => $day->toDateString(),
                    'subtotal' => $amount,
                    'discount_amount' => 0,
                    'tax_amount' => 0,
                    'total' => $amount,
                    'paid_amount' => $amount,
                    'payment_status' => InvoicePaymentStatus::Paid->value,
                    'payment_method' => $method,
                    'created_by' => $admin?->id,
                ]);

                InvoiceItem::query()->create([
                    'invoice_id' => $invoice->id,
                    'service_id' => $booking->service_id,
                    'description' => $booking->service?->name ?? 'Service',
                    'quantity' => 1,
                    'unit_price' => $amount,
                    'amount' => $amount,
                ]);

                Payment::query()->create([
                    'branch_id' => $branch->id,
                    'invoice_id' => $invoice->id,
                    'customer_id' => $booking->customer_id,
                    'amount' => $amount,
                    'method' => $method,
                    'paid_at' => $day->toDateString(),
                    'status' => PaymentTransactionStatus::Completed->value,
                    'created_by' => $admin?->id,
                ]);
            }

            // A couple of admin-raised invoices still being paid off.
            $year = (int) now()->format('Y');
            foreach ([0.0, 0.5] as $paidShare) {
                $customerId = $bookings->random()?->customer_id;
                if (! $customerId) {
                    break;
                }
                $sequences[$year] = ($sequences[$year] ?? 0) + 1;
                $total = (float) (random_int(40, 150) * 100);
                $paid = round($total * $paidShare, 2);

                $invoice = Invoice::query()->create([
                    'branch_id' => $branch->id,
                    'invoice_number' => sprintf('%s-%d-%05d', $branch->code, $year, $sequences[$year]),
                    'customer_id' => $customerId,
                    'source' => InvoiceSource::Admin->value,
                    'issue_date' => now()->subDays(random_int(2, 20))->toDateString(),
                    'due_date' => now()->addDays(10)->toDateString(),
                    'subtotal' => $total,
                    'discount_amount' => 0,
                    'tax_amount' => 0,
                    'total' => $total,
                    'paid_amount' => $paid,
                    'payment_status' => $paid > 0 ? InvoicePaymentStatus::PartiallyPaid->value : InvoicePaymentStatus::Unpaid->value,
                    'payment_method' => $paid > 0 ? 'cash' : null,
                    'notes' => 'Bridal party booking — balance due on the day.',
                    'created_by' => $admin?->id,
                ]);

                InvoiceItem::query()->create([
                    'invoice_id' => $invoice->id,
                    'description' => 'Bridal Nail Package (group of 3)',
                    'quantity' => 1,
                    'unit_price' => $total,
                    'amount' => $total,
                ]);

                if ($paid > 0) {
                    Payment::query()->create([
                        'branch_id' => $branch->id,
                        'invoice_id' => $invoice->id,
                        'customer_id' => $customerId,
                        'amount' => $paid,
                        'method' => 'cash',
                        'paid_at' => $invoice->issue_date,
                        'status' => PaymentTransactionStatus::Completed->value,
                        'created_by' => $admin?->id,
                    ]);
                }
            }
        });
    }

    private function truncateTables(): void
    {
        Schema::disableForeignKeyConstraints();

        foreach (['payments', 'invoice_items', 'invoices', 'expenses'] as $table) {
            DB::table($table)->truncate();
        }

        Schema::enableForeignKeyConstraints();
    }
}
