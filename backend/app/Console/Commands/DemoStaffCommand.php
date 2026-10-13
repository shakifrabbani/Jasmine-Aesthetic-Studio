<?php

declare(strict_types=1);

namespace App\Console\Commands;

use App\Enums\StaffStatus;
use App\Models\Branch;
use App\Models\Service;
use App\Models\Staff;
use App\Models\StaffWorkingHour;
use Illuminate\Console\Command;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/**
 * Placeholder team so the website's "Our Expert Team" section and the
 * booking form's artist picker aren't empty before the salon adds its real
 * nail artists. Safe on a live database: it only ever adds (or removes) its
 * own rows — recognised by their reserved @demo-staff.example.com emails —
 * and never touches real staff, customers or bookings.
 *
 *   php artisan demo:staff                   add the demo team (re-running is a no-op)
 *   php artisan demo:staff --remove          take it off the site (soft delete)
 *   php artisan demo:staff --remove --purge  delete it for good, schedules and all
 *                                            (go-live clean-up; bookings keep their
 *                                            history, just without an artist)
 *
 * Unlike DemoDataSeeder (a full demo install that truncates tables), this is
 * meant for a live site.
 */
class DemoStaffCommand extends Command
{
    /** Never a real inbox (RFC 2606) — doubles as the marker for --remove. */
    public const string EMAIL_DOMAIN = 'demo-staff.example.com';

    /** [name, designation, specialization (a menu category), years of experience] */
    private const array TEAM = [
        ['Hira Javed', 'Senior Nail Technician', 'Nail Extensions', 7],
        ['Mahnoor Ali', 'Nail Art Specialist', 'Nail Art', 5],
        ['Areeba Khan', 'Gel Specialist', 'Gel Polish', 4],
        ['Iqra Sheikh', 'Pedicure Specialist', 'Pedicures', 6],
        ['Sana Tariq', 'Manicure Specialist', 'Manicures', 3],
        ['Zoya Imran', 'Nail Artist', 'Nail Art', 2],
        ['Fiza Noor', 'Extension Specialist', 'Nail Extensions', 4],
        ['Kinza Malik', 'Nail Care Technician', 'Nail Care & Add-ons', 3],
    ];

    protected $signature = 'demo:staff
        {--remove : Remove the demo team again}
        {--purge : With --remove, delete permanently instead of soft-deleting}';

    protected $description = 'Add (or --remove) a placeholder team of nail artists for the website';

    public function handle(): int
    {
        return $this->option('remove') ? $this->remove() : $this->add();
    }

    private function add(): int
    {
        $branches = Branch::query()->active()->ordered()->get();
        if ($branches->isEmpty()) {
            $this->error('No active branches — create a branch first.');

            return self::FAILURE;
        }

        // Only categories the menu actually has, so every artist is bookable
        // for real services (the booking form matches on specialization).
        $categories = Service::query()->where('status', 'published')->whereNotNull('category')
            ->distinct()->pluck('category')->all();

        $created = $restored = 0;
        DB::transaction(function () use ($branches, $categories, &$created, &$restored): void {
            foreach (self::TEAM as $i => [$name, $designation, $specialization, $years]) {
                $existing = Staff::query()->withTrashed()->where('email', self::emailFor($name))->first();
                if ($existing) {
                    // Added before (and maybe --removed since): bring it back, never duplicate.
                    if ($existing->trashed()) {
                        $existing->restore();
                        $restored++;
                    }

                    continue;
                }

                $member = Staff::create([
                    'branch_id' => $branches[$i % $branches->count()]->id,
                    'name' => $name,
                    'email' => self::emailFor($name),
                    'designation' => $designation,
                    'specialization' => in_array($specialization, $categories, true) ? $specialization : ($categories[$i % max(count($categories), 1)] ?? null),
                    'experience_years' => $years,
                    'working_hours_start' => '11:00',
                    'working_hours_end' => '23:00',
                    'status' => StaffStatus::Active->value,
                    'is_featured' => $i < 4,
                    'display_order' => 100 + $i, // after any real staff
                    'hired_at' => Carbon::today()->subMonths(4 + $i), // the salon opened a year ago
                ]);

                // The salon's hours (11 AM – 11 PM) Mon–Sat, 15:00–16:00 break; Sunday off.
                foreach (range(1, 6) as $day) {
                    StaffWorkingHour::create([
                        'staff_id' => $member->id,
                        'day_of_week' => $day,
                        'start_time' => '11:00:00',
                        'end_time' => '23:00:00',
                        'break_start' => '15:00:00',
                        'break_end' => '16:00:00',
                        'is_available' => true,
                    ]);
                }

                $created++;
            }
        });

        $total = Staff::query()->where('email', 'like', '%@'.self::EMAIL_DOMAIN)->count();
        $this->info("Demo team: {$created} added, {$restored} restored, {$total} on the site across {$branches->count()} branch(es).");
        $this->line('Remove them later with: php artisan demo:staff --remove');

        return self::SUCCESS;
    }

    private function remove(): int
    {
        // Soft delete by default: any booking someone made with a demo artist
        // keeps its staff link. --purge deletes for good — the database
        // cascades their schedules, attendance and leave, and bookings just
        // lose the artist (staff_id → null).
        $purge = (bool) $this->option('purge');
        $members = Staff::query()->withoutGlobalScopes()->when($purge, fn ($q) => $q->withTrashed())
            ->where('email', 'like', '%@'.self::EMAIL_DOMAIN)->get();
        DB::transaction(fn () => $members->each(fn (Staff $member) => $purge ? $member->forceDelete() : $member->delete()));

        $this->info('Demo team '.($purge ? 'deleted permanently' : 'removed').": {$members->count()} staff.");

        return self::SUCCESS;
    }

    public static function emailFor(string $name): string
    {
        return str_replace(' ', '.', strtolower($name)).'@'.self::EMAIL_DOMAIN;
    }
}
