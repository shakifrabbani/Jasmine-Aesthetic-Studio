<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

/*
 * Staff salary, commission, incentive and payroll.
 *
 * - staff_salary_profiles: effective-dated pay terms (a raise adds a row, it
 *   never rewrites history). staff.salary stays as the "current base" shown
 *   on the staff form and is kept in sync by the service.
 * - payroll_adjustments: one-off bonuses / allowances (earnings) and
 *   penalties / absence cuts (deductions) for a month.
 * - salary_advances + payroll_advance_recoveries: money lent to staff and
 *   the instalments taken back through payroll (never more than is owed).
 * - payrolls (+ payroll_items): one payslip per staff member per month. The
 *   unique active_key stops a second live payroll for the same month; a
 *   voided payroll clears its key and stays on record.
 * - commission_entries: which invoice line was paid out in which payroll.
 *   unique(invoice_item_id, kind) is what makes double-counting impossible.
 * - payroll_payments: each instalment actually paid out; reversed rather than
 *   deleted. Every payment and advance points at the Expense row it created.
 *
 * Money is DECIMAL(12,2) throughout. Money tables use restrictOnDelete, so a
 * staff member or branch with pay history cannot be hard-deleted by accident.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('staff_salary_profiles', function (Blueprint $table) {
            $table->id();
            $table->uuid('uuid')->unique();
            $table->foreignId('branch_id')->constrained('branches')->restrictOnDelete();
            $table->foreignId('staff_id')->constrained('staff')->restrictOnDelete();
            $table->date('effective_from');
            $table->string('salary_type', 24); // fixed | fixed_commission | commission_only | fixed_incentive
            $table->decimal('base_salary', 12, 2)->default(0);
            $table->string('commission_basis', 24)->nullable(); // services | selected_services | product_sales | all_sales
            $table->decimal('commission_rate', 5, 2)->default(0);
            $table->string('incentive_type', 12)->nullable(); // fixed | percentage
            $table->decimal('incentive_value', 12, 2)->default(0); // Rs. when fixed, % when percentage
            $table->decimal('incentive_target', 12, 2)->default(0); // monthly sales that must be reached first
            $table->string('notes', 500)->nullable();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->unique(['staff_id', 'effective_from']);
            $table->index('branch_id');
        });

        Schema::create('staff_salary_profile_service', function (Blueprint $table) {
            $table->foreignId('staff_salary_profile_id')->constrained('staff_salary_profiles')->cascadeOnDelete();
            $table->foreignId('service_id')->constrained('services')->cascadeOnDelete();
            $table->primary(['staff_salary_profile_id', 'service_id']);
        });

        Schema::create('payrolls', function (Blueprint $table) {
            $table->id();
            $table->uuid('uuid')->unique();
            $table->foreignId('branch_id')->constrained('branches')->restrictOnDelete();
            $table->foreignId('staff_id')->constrained('staff')->restrictOnDelete();
            $table->char('period', 7); // YYYY-MM
            $table->date('period_start');
            $table->date('period_end');
            $table->string('status', 20)->default('draft'); // draft | pending_approval | approved | voided
            $table->string('payment_status', 20)->default('unpaid'); // unpaid | partially_paid | paid
            $table->string('salary_type', 24);
            $table->decimal('base_amount', 12, 2)->default(0);
            $table->decimal('commission_amount', 12, 2)->default(0);
            $table->decimal('incentive_amount', 12, 2)->default(0);
            $table->decimal('other_earnings', 12, 2)->default(0);
            $table->decimal('gross_amount', 12, 2)->default(0);
            $table->decimal('advance_recovery', 12, 2)->default(0);
            $table->decimal('other_deductions', 12, 2)->default(0);
            $table->decimal('total_deductions', 12, 2)->default(0);
            $table->decimal('net_payable', 12, 2)->default(0);
            $table->decimal('paid_amount', 12, 2)->default(0);
            // "staffId:period" while the payroll is live, NULL once voided — unique() lets many NULLs through.
            $table->string('active_key', 40)->nullable()->unique();
            $table->json('rule_snapshot')->nullable(); // the pay terms and totals this payroll was calculated from
            $table->string('notes', 500)->nullable();
            $table->foreignId('generated_by')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('approved_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('approved_at')->nullable();
            $table->foreignId('voided_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('voided_at')->nullable();
            $table->string('void_reason', 500)->nullable();
            $table->timestamps();

            $table->index(['branch_id', 'period']);
            $table->index(['staff_id', 'period']);
            $table->index(['status', 'payment_status']);
        });

        Schema::create('payroll_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('payroll_id')->constrained('payrolls')->cascadeOnDelete();
            $table->string('type', 20); // base_salary | commission | incentive | earning | advance_recovery | deduction
            $table->string('description', 255);
            $table->decimal('amount', 12, 2); // always positive; "type" says whether it adds or takes away
            $table->json('meta')->nullable();
            $table->timestamps();

            $table->index(['payroll_id', 'type']);
        });

        Schema::create('payroll_adjustments', function (Blueprint $table) {
            $table->id();
            $table->uuid('uuid')->unique();
            $table->foreignId('branch_id')->constrained('branches')->restrictOnDelete();
            $table->foreignId('staff_id')->constrained('staff')->restrictOnDelete();
            $table->char('period', 7);
            $table->string('kind', 12); // earning | deduction
            $table->string('category', 24);
            $table->decimal('amount', 12, 2);
            $table->string('reason', 255)->nullable();
            $table->foreignId('payroll_id')->nullable()->constrained('payrolls')->nullOnDelete(); // set once a payroll has taken it
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
            $table->softDeletes();

            $table->index(['staff_id', 'period']);
            $table->index('branch_id');
        });

        Schema::create('salary_advances', function (Blueprint $table) {
            $table->id();
            $table->uuid('uuid')->unique();
            $table->foreignId('branch_id')->constrained('branches')->restrictOnDelete();
            $table->foreignId('staff_id')->constrained('staff')->restrictOnDelete();
            $table->decimal('amount', 12, 2);
            $table->decimal('recovered_amount', 12, 2)->default(0);
            $table->decimal('installment_amount', 12, 2)->nullable(); // per payroll; NULL = take whatever is left
            $table->date('issued_on');
            $table->string('payment_method', 20);
            $table->string('reason', 255)->nullable();
            $table->string('status', 12)->default('active'); // active | settled | cancelled
            $table->foreignId('expense_id')->nullable()->constrained('expenses')->nullOnDelete();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('cancelled_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('cancelled_at')->nullable();
            $table->timestamps();

            $table->index(['staff_id', 'status']);
            $table->index('branch_id');
        });

        Schema::create('payroll_advance_recoveries', function (Blueprint $table) {
            $table->id();
            $table->foreignId('payroll_id')->constrained('payrolls')->cascadeOnDelete();
            $table->foreignId('salary_advance_id')->constrained('salary_advances')->restrictOnDelete();
            $table->decimal('amount', 12, 2);
            $table->timestamps();

            $table->unique(['payroll_id', 'salary_advance_id']);
        });

        Schema::create('commission_entries', function (Blueprint $table) {
            $table->id();
            $table->foreignId('payroll_id')->constrained('payrolls')->cascadeOnDelete();
            $table->foreignId('staff_id')->constrained('staff')->restrictOnDelete();
            $table->foreignId('invoice_item_id')->constrained('invoice_items')->cascadeOnDelete();
            $table->string('kind', 12)->default('commission'); // commission | clawback
            $table->decimal('base_amount', 12, 2); // the line's net sale value the rate was applied to
            $table->decimal('rate', 5, 2);
            $table->decimal('amount', 12, 2); // negative for a clawback
            $table->timestamps();

            // One payout (and at most one claw-back) per invoice line, ever.
            $table->unique(['invoice_item_id', 'kind']);
            $table->index('staff_id');
        });

        Schema::create('payroll_payments', function (Blueprint $table) {
            $table->id();
            $table->uuid('uuid')->unique();
            $table->foreignId('branch_id')->constrained('branches')->restrictOnDelete();
            $table->foreignId('payroll_id')->constrained('payrolls')->restrictOnDelete();
            $table->foreignId('staff_id')->constrained('staff')->restrictOnDelete();
            $table->decimal('amount', 12, 2);
            $table->string('method', 20); // cash | bank_transfer | jazzcash | easypaisa | other
            $table->date('paid_on');
            $table->string('reference', 120)->nullable();
            $table->string('notes', 500)->nullable();
            $table->string('receipt_path')->nullable();
            $table->string('status', 12)->default('posted'); // posted | reversed
            $table->foreignId('expense_id')->nullable()->constrained('expenses')->nullOnDelete();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('reversed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('reversed_at')->nullable();
            $table->string('reverse_reason', 500)->nullable();
            $table->timestamps();

            $table->index(['payroll_id', 'status']);
            $table->index(['branch_id', 'paid_on']);
            $table->index('staff_id');
        });

        $this->seedProfilesFromCurrentSalaries();
    }

    /** Staff who already have a salary on file start with a plain fixed-salary profile carrying it. */
    private function seedProfilesFromCurrentSalaries(): void
    {
        $rows = DB::table('staff')->whereNull('deleted_at')->whereNotNull('branch_id')->where('salary', '>', 0)->get(['id', 'branch_id', 'salary', 'hired_at', 'created_at']);

        foreach ($rows as $staff) {
            DB::table('staff_salary_profiles')->insert([
                'uuid' => (string) Str::uuid(),
                'branch_id' => $staff->branch_id,
                'staff_id' => $staff->id,
                'effective_from' => $staff->hired_at ?: substr((string) $staff->created_at, 0, 10),
                'salary_type' => 'fixed',
                'base_salary' => $staff->salary,
                'notes' => 'Carried over from the salary on the staff record.',
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('payroll_payments');
        Schema::dropIfExists('commission_entries');
        Schema::dropIfExists('payroll_advance_recoveries');
        Schema::dropIfExists('salary_advances');
        Schema::dropIfExists('payroll_adjustments');
        Schema::dropIfExists('payroll_items');
        Schema::dropIfExists('payrolls');
        Schema::dropIfExists('staff_salary_profile_service');
        Schema::dropIfExists('staff_salary_profiles');
    }
};
