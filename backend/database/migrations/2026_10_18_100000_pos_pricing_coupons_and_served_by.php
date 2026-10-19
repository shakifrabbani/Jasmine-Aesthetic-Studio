<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * The till's bill, made exact. Additive only — no existing column changes
 * and no amount on any existing bill is touched.
 *
 * - categories.pos_price_editable: the one category whose prices the till
 *   may change on a bill (every other price, and every deal, is fixed).
 * - invoice_items.list_price: the menu price of a line when it was sold,
 *   beside unit_price (what was charged). Null on older bills.
 * - invoices.staff_id / staff_name: who served the client. The name is a
 *   snapshot, so a bill keeps naming that person after they're renamed or
 *   leave. Older bills are filled in from the bookings they completed.
 * - invoices.coupon_id / coupon_code + coupon_redemptions.invoice_id,
 *   branch_id, status, reversed_at: a coupon is used up by a bill, and given
 *   back when that bill is voided; the redemption row is the audit trail.
 * - coupons.name and coupon_branch (empty = every branch).
 * - customers.phone_normalized (unique): one client per phone number,
 *   enforced by the database, so two tills can never create the same client
 *   twice. Existing rows are filled in oldest first; a later duplicate of a
 *   number keeps its row but is left without the key (listed in the output
 *   so it can be merged by hand) rather than being changed or merged here.
 *
 * down() drops these columns/tables, and with them the served-by names,
 * coupon links and list prices recorded since — take a backup first.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('categories', function (Blueprint $table) {
            $table->boolean('pos_price_editable')->default(false)->after('status');
        });

        Schema::table('invoice_items', function (Blueprint $table) {
            $table->decimal('list_price', 10, 2)->nullable()->after('unit_price');
        });

        Schema::table('coupons', function (Blueprint $table) {
            $table->string('name')->nullable()->after('code');
        });

        Schema::create('coupon_branch', function (Blueprint $table) {
            $table->foreignId('coupon_id')->constrained()->cascadeOnDelete();
            $table->foreignId('branch_id')->constrained()->cascadeOnDelete();
            $table->primary(['coupon_id', 'branch_id']);
        });

        Schema::table('invoices', function (Blueprint $table) {
            $table->foreignId('staff_id')->nullable()->after('booking_id')->constrained('staff')->nullOnDelete();
            $table->string('staff_name')->nullable()->after('staff_id');
            $table->foreignId('coupon_id')->nullable()->after('staff_name')->constrained('coupons')->nullOnDelete();
            $table->string('coupon_code', 50)->nullable()->after('coupon_id');
        });

        Schema::table('coupon_redemptions', function (Blueprint $table) {
            $table->foreignId('invoice_id')->nullable()->after('customer_id')->constrained('invoices')->nullOnDelete();
            $table->foreignId('branch_id')->nullable()->after('invoice_id')->constrained('branches')->nullOnDelete();
            $table->string('status', 20)->default('redeemed')->after('discount_applied');
            $table->dateTime('reversed_at')->nullable()->after('redeemed_at');

            $table->unique('invoice_id');
            $table->index(['coupon_id', 'status']);
        });

        Schema::table('customers', function (Blueprint $table) {
            $table->string('phone_normalized', 32)->nullable()->after('phone');
            $table->unique('phone_normalized');
        });

        $this->backfillServedBy();
        $this->backfillPhoneKeys();
    }

    public function down(): void
    {
        Schema::table('customers', function (Blueprint $table) {
            $table->dropUnique(['phone_normalized']);
            $table->dropColumn('phone_normalized');
        });

        Schema::table('coupon_redemptions', function (Blueprint $table) {
            $table->dropIndex(['coupon_id', 'status']);
            // MySQL keeps an index while a foreign key uses it: the key goes first.
            $table->dropForeign(['invoice_id']);
            $table->dropUnique(['invoice_id']);
            $table->dropColumn('invoice_id');
            $table->dropConstrainedForeignId('branch_id');
            $table->dropColumn(['status', 'reversed_at']);
        });

        Schema::table('invoices', function (Blueprint $table) {
            $table->dropConstrainedForeignId('coupon_id');
            $table->dropColumn('coupon_code');
            $table->dropConstrainedForeignId('staff_id');
            $table->dropColumn('staff_name');
        });

        Schema::dropIfExists('coupon_branch');

        Schema::table('coupons', function (Blueprint $table) {
            $table->dropColumn('name');
        });

        Schema::table('invoice_items', function (Blueprint $table) {
            $table->dropColumn('list_price');
        });

        Schema::table('categories', function (Blueprint $table) {
            $table->dropColumn('pos_price_editable');
        });
    }

    /** Each older bill credits the staff member on the bookings it completed (its own booking first). */
    private function backfillServedBy(): void
    {
        DB::table('invoices')->whereNull('staff_id')->orderBy('id')->select(['id', 'booking_id'])
            ->chunkById(500, function ($invoices): void {
                foreach ($invoices as $invoice) {
                    $staffId = DB::table('bookings')
                        ->whereNotNull('staff_id')
                        ->where(fn ($q) => $q->where('id', $invoice->booking_id)->orWhere('invoice_id', $invoice->id))
                        ->orderByRaw('CASE WHEN id = ? THEN 0 ELSE 1 END', [(int) $invoice->booking_id])
                        ->orderBy('id')
                        ->value('staff_id');

                    if ($staffId === null) {
                        continue;
                    }

                    DB::table('invoices')->where('id', $invoice->id)->update([
                        'staff_id' => $staffId,
                        'staff_name' => DB::table('staff')->where('id', $staffId)->value('name'),
                    ]);
                }
            });
    }

    private function backfillPhoneKeys(): void
    {
        $taken = [];
        $duplicates = [];

        DB::table('customers')->whereNull('deleted_at')->orderBy('id')->select(['id', 'phone'])
            ->chunkById(500, function ($customers) use (&$taken, &$duplicates): void {
                foreach ($customers as $customer) {
                    $key = $this->normalize((string) $customer->phone);
                    if ($key === null) {
                        continue;
                    }

                    if (isset($taken[$key])) {
                        $duplicates[] = "customer #{$customer->id} shares {$key} with #{$taken[$key]}";

                        continue;
                    }

                    $taken[$key] = $customer->id;
                    DB::table('customers')->where('id', $customer->id)->update(['phone_normalized' => $key]);
                }
            });

        if ($duplicates !== [] && app()->runningInConsole() && ! app()->runningUnitTests()) {
            echo '  Customers sharing a phone number (left unkeyed, merge by hand): '.implode('; ', $duplicates).PHP_EOL;
        }
    }

    /** App\Support\Phone::normalize() as it is today — a migration must not change when that class does. */
    private function normalize(string $phone): ?string
    {
        $digits = preg_replace('/\D+/', '', $phone) ?? '';
        if ($digits === '') {
            return null;
        }

        $countryCode = (string) config('pos.phone.country_code', '92');
        $trunk = (string) config('pos.phone.trunk_prefix', '0');

        // 00 is the international dialling prefix: "0092..." is "+92...".
        if ($countryCode !== '' && str_starts_with($digits, '00'.$countryCode)) {
            $digits = substr($digits, 2);
        }
        if ($countryCode !== '' && str_starts_with($digits, $countryCode) && ! str_starts_with($digits, $trunk)) {
            $digits = $trunk.substr($digits, strlen($countryCode));
        }

        return $digits;
    }
};
