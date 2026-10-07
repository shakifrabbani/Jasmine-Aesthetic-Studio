<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

/**
 * Turns the single-salon schema into a multi-branch one:
 *
 * - users gain a role (super_admin | branch_admin), an owning branch (branch
 *   admins only) and an is_active switch the Super Admin controls.
 * - Every operational table — staff, bookings, invoices, payments, expenses,
 *   activity_logs — gains a branch_id. Shared/global data (services,
 *   customers, website CMS, marketing) deliberately does NOT: one website,
 *   one catalogue, one customer base across all branches.
 *
 * branch_id stays nullable at the DB level so this can run against a
 * database that already has rows; the backfill below adopts any existing
 * data into a "Main Branch", and the application layer (BranchContext::
 * resolveForWrite()) guarantees every new row gets a branch.
 */
return new class extends Migration
{
    /** Table => column the composite (branch_id, <column>) index pairs with. */
    private const array BRANCH_SCOPED_TABLES = [
        'staff' => 'status',
        'bookings' => 'scheduled_at',
        'invoices' => 'issue_date',
        'payments' => 'paid_at',
        'expenses' => 'date',
        'activity_logs' => 'created_at',
    ];

    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            // Least-privileged default: a user row inserted without an
            // explicit role can't reach any Super Admin surface, and with no
            // branch_id it can't reach any branch either.
            $table->string('role', 20)->default('branch_admin')->after('password');
            $table->foreignId('branch_id')->nullable()->after('role')->constrained('branches')->nullOnDelete();
            $table->string('phone', 32)->nullable()->after('email');
            $table->boolean('is_active')->default(true)->after('branch_id');
            $table->index(['role', 'branch_id']);
        });

        // Every account that existed before branches did was the salon's own
        // admin login — it becomes the Super Admin.
        DB::table('users')->update(['role' => 'super_admin']);

        foreach (self::BRANCH_SCOPED_TABLES as $tableName => $pairedColumn) {
            Schema::table($tableName, function (Blueprint $table) use ($tableName, $pairedColumn) {
                // restrict, not cascade/null: a branch's financial history
                // must never silently lose (or take down) its owner. Branches
                // are soft-deleted in practice, so this only ever bites a
                // hand-written DELETE.
                $table->foreignId('branch_id')->nullable()->after('id')->constrained('branches')->restrictOnDelete();
                $table->index(['branch_id', $pairedColumn], "{$tableName}_branch_{$pairedColumn}_index");
            });
        }

        $this->adoptExistingDataIntoMainBranch();
    }

    public function down(): void
    {
        foreach (array_keys(self::BRANCH_SCOPED_TABLES) as $tableName) {
            Schema::table($tableName, function (Blueprint $table) use ($tableName) {
                $table->dropForeign(['branch_id']);
                $table->dropIndex("{$tableName}_branch_".self::BRANCH_SCOPED_TABLES[$tableName].'_index');
                $table->dropColumn('branch_id');
            });
        }

        Schema::table('users', function (Blueprint $table) {
            $table->dropForeign(['branch_id']);
            $table->dropIndex(['role', 'branch_id']);
            $table->dropColumn(['role', 'branch_id', 'phone', 'is_active']);
        });
    }

    private function adoptExistingDataIntoMainBranch(): void
    {
        $hasData = collect(array_keys(self::BRANCH_SCOPED_TABLES))
            ->reject(fn (string $table) => $table === 'activity_logs')
            ->contains(fn (string $table) => DB::table($table)->exists());

        if (! $hasData) {
            return;
        }

        $now = Carbon::now();
        $branchId = DB::table('branches')->insertGetId([
            'uuid' => (string) Str::uuid(),
            'name' => 'Main Branch',
            'code' => 'MAIN',
            'slug' => 'main-branch',
            'status' => 'active',
            'display_order' => 0,
            'created_at' => $now,
            'updated_at' => $now,
        ]);

        foreach (array_keys(self::BRANCH_SCOPED_TABLES) as $tableName) {
            DB::table($tableName)->whereNull('branch_id')->update(['branch_id' => $branchId]);
        }
    }
};
