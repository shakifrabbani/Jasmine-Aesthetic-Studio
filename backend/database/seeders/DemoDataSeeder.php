<?php

declare(strict_types=1);

namespace Database\Seeders;

use App\Enums\BookingStatus;
use App\Models\ActivityLog;
use App\Models\Booking;
use App\Models\Branch;
use App\Models\Customer;
use App\Models\Service;
use App\Models\Staff;
use App\Models\StaffWorkingHour;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Demo-only: a realistic 12 months of nail-bar activity across every
 * branch, so dashboards, the branch overview and reports have something
 * meaningful to show. Never run this against a live database that already
 * has real staff/customers/bookings — it truncates those tables first (so
 * re-running doesn't stack duplicates).
 *
 * Needs the branches (BranchSeeder) and the service menu
 * (PriceGuideServicesSeeder) to exist first — DatabaseSeeder runs them in
 * that order.
 *
 * Deliberately does NOT use WithoutModelEvents — HasUuid fills the `uuid`
 * column from a `creating` event, and Booking generates its `reference` the
 * same way.
 */
class DemoDataSeeder extends Seeder
{
    /** [name, designation, specialization (= a menu category)] — dealt round-robin to branches. */
    private const array STAFF = [
        ['Hira Javed', 'Senior Nail Technician', 'Nail Extensions'],
        ['Mahnoor Ali', 'Nail Artist', 'Nail Art'],
        ['Sana Tariq', 'Nail Technician', 'Manicures'],
        ['Iqra Sheikh', 'Pedicure Specialist', 'Pedicures'],
        ['Areeba Khan', 'Gel Specialist', 'Gel Polish'],
        ['Zoya Imran', 'Nail Artist', 'Nail Art'],
        ['Fiza Noor', 'Extension Specialist', 'Nail Extensions'],
        ['Kinza Malik', 'Nail Technician', 'Pedicures'],
    ];

    private const array FIRST_NAMES = [
        'Aisha', 'Ayesha', 'Hania', 'Dua', 'Eman', 'Fatima', 'Ghazal', 'Hafsa', 'Inaya', 'Javeria',
        'Komal', 'Laiba', 'Maham', 'Nimra', 'Oshin', 'Pariza', 'Rabia', 'Saba', 'Tooba', 'Urooj',
        'Warda', 'Yumna', 'Zara', 'Alishba', 'Bisma', 'Daniya', 'Esha', 'Fariha', 'Hoorain', 'Mehwish',
    ];

    private const array LAST_NAMES = [
        'Ahmed', 'Butt', 'Chaudhry', 'Durrani', 'Farooq', 'Gillani', 'Hussain', 'Iqbal', 'Jamil',
        'Khan', 'Lodhi', 'Malik', 'Naqvi', 'Qureshi', 'Rana', 'Siddiqui', 'Tariq', 'Usmani', 'Zaidi',
    ];

    public function run(): void
    {
        $branches = Branch::query()->ordered()->get();
        $services = Service::query()->where('status', 'published')->get();

        if ($branches->isEmpty() || $services->isEmpty()) {
            $this->command?->warn('DemoDataSeeder skipped: run BranchSeeder and PriceGuideServicesSeeder first.');

            return;
        }

        $this->truncateDemoTables();

        $staff = collect(self::STAFF)->map(fn (array $s, int $i) => Staff::create([
            'branch_id' => $branches[$i % $branches->count()]->id,
            'name' => $s[0],
            'designation' => $s[1],
            'specialization' => $s[2],
            'email' => strtolower(str_replace(' ', '.', $s[0])).'@trendingnailbar.com',
            'phone' => '+92 3'.random_int(0, 4).random_int(0, 9).' '.random_int(1000000, 9999999),
            'experience_years' => random_int(1, 8),
            'salary' => random_int(40, 90) * 1000,
            'working_hours_start' => '11:00',
            'working_hours_end' => '21:00',
            'status' => 'active',
            'is_featured' => $i < 4,
            'display_order' => $i,
            'hired_at' => Carbon::now()->subMonths(random_int(2, 12)),
        ]));

        $customers = collect(range(1, 80))->map(function (int $i): Customer {
            $name = self::FIRST_NAMES[array_rand(self::FIRST_NAMES)].' '.self::LAST_NAMES[array_rand(self::LAST_NAMES)];

            return Customer::create([
                'name' => $name,
                'phone' => '+92 3'.random_int(0, 4).random_int(0, 9).' '.random_int(1000000, 9999999),
                'email' => strtolower(str_replace(' ', '.', $name)).$i.'@example.com',
                // Spread signups across the year so "recent customers" is meaningful.
                'created_at' => Carbon::now()->subDays(random_int(0, 330)),
            ]);
        });

        $this->seedStaffSchedules($staff);
        // One transaction: thousands of single-row inserts are otherwise one
        // disk sync each (painfully slow on SQLite).
        DB::transaction(fn () => $this->seedBookings($customers, $staff, $services));
        $this->seedActivityLog($branches);
    }

    /**
     * Everyone works Mon–Sat 11:00–21:00 with a 15:00–16:00 break (Sunday
     * off) — enough real schedule data for the booking conflict checks
     * (working hours / breaks) to have something to bite on.
     */
    private function seedStaffSchedules(Collection $staff): void
    {
        foreach ($staff as $member) {
            foreach (range(1, 6) as $dayOfWeek) { // Monday(1)..Saturday(6) — Sunday(0) left unavailable
                StaffWorkingHour::create([
                    'staff_id' => $member->id,
                    'day_of_week' => $dayOfWeek,
                    'start_time' => '11:00:00',
                    'end_time' => '21:00:00',
                    'break_start' => '15:00:00',
                    'break_end' => '16:00:00',
                    'is_available' => true,
                ]);
            }
        }
    }

    private function seedBookings(Collection $customers, Collection $staff, Collection $services): void
    {
        $start = Carbon::now()->startOfMonth()->subMonths(11);

        for ($monthOffset = 0; $monthOffset < 12; $monthOffset++) {
            $monthStart = $start->copy()->addMonths($monthOffset);
            // Gentle upward trend + noise, so the revenue chart reads like a
            // growing business rather than random scatter (~6–10 visits a day
            // per branch).
            $count = (int) round(380 + ($monthOffset * 25) + random_int(-30, 40));

            for ($i = 0; $i < $count; $i++) {
                $service = $services->random();
                $member = $staff->random();
                $scheduledAt = $monthStart->copy()
                    ->addDays(random_int(0, $monthStart->daysInMonth - 1))
                    ->setTime(random_int(11, 20), [0, 15, 30, 45][random_int(0, 3)]);

                Booking::create([
                    // An appointment belongs to the branch its nail tech works at.
                    'branch_id' => $member->branch_id,
                    'customer_id' => $customers->random()->id,
                    'staff_id' => $member->id,
                    'service_id' => $service->id,
                    'scheduled_at' => $scheduledAt,
                    'ends_at' => $scheduledAt->copy()->addMinutes((int) ($service->duration_minutes ?? 60)),
                    'status' => $this->statusFor($scheduledAt),
                    // Snapshot, occasionally discounted — mirrors real billing.
                    'price' => random_int(1, 5) === 1
                        ? round((float) $service->price * 0.9, 2)
                        : $service->price,
                    'created_at' => $scheduledAt->copy()->subDays(random_int(1, 14)),
                ]);
            }
        }
    }

    /**
     * Past visits are resolved (mostly completed, a few cancelled/no-shows);
     * only future ones can still be waiting — some confirmed by the branch,
     * some fresh website requests still pending.
     */
    private function statusFor(Carbon $scheduledAt): string
    {
        $roll = random_int(1, 100);

        if ($scheduledAt->isFuture()) {
            return match (true) {
                $roll <= 65 => BookingStatus::Approved->value,
                $roll <= 95 => BookingStatus::Pending->value,
                default => BookingStatus::Cancelled->value,
            };
        }

        return match (true) {
            $roll <= 88 => BookingStatus::Completed->value,
            $roll <= 95 => BookingStatus::Cancelled->value,
            default => BookingStatus::NoShow->value,
        };
    }

    private function seedActivityLog(Collection $branches): void
    {
        $admin = User::query()->where('role', 'super_admin')->first();

        $entries = [
            ['booking.created', 'New booking placed for Gel Manicure'],
            ['customer.created', 'New customer registered'],
            ['booking.completed', 'Booking marked as completed'],
            ['service.updated', 'Price updated for Acrylic Full Set'],
            ['staff.created', 'New nail artist added to the team'],
            ['booking.cancelled', 'Booking cancelled by customer'],
            ['booking.created', 'New booking placed for Spa Pedicure'],
            ['service.created', 'New nail art design added to the menu'],
        ];

        foreach ($entries as $i => [$action, $description]) {
            ActivityLog::create([
                'branch_id' => $branches[$i % $branches->count()]->id,
                'user_id' => $admin?->id,
                'action' => $action,
                'description' => $description,
                'created_at' => Carbon::now()->subHours($i * 3 + random_int(0, 2)),
            ]);
        }
    }

    private function truncateDemoTables(): void
    {
        // FK checks off so the child-first ordering doesn't matter, then back
        // on immediately — leaving them off would let later seeders insert
        // orphans silently. Schema's helpers work on MySQL and SQLite alike.
        Schema::disableForeignKeyConstraints();

        foreach (['payments', 'invoice_items', 'invoices', 'bookings', 'activity_logs', 'customers', 'staff_attendances', 'staff_leaves', 'staff_working_hours', 'staff_service', 'staff'] as $table) {
            DB::table($table)->truncate();
        }

        Schema::enableForeignKeyConstraints();
    }
}
