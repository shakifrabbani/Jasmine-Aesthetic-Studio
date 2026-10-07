<?php

declare(strict_types=1);

namespace App\Services;

use App\Enums\CustomerStatus;
use App\Enums\MembershipTier;
use App\Models\Branch;
use App\Models\Customer;
use App\Models\Service;
use App\Models\Staff;
use App\Repositories\Interfaces\CustomerRepositoryInterface;
use App\Repositories\Interfaces\ServiceRepositoryInterface;
use App\Repositories\Interfaces\StaffRepositoryInterface;
use App\Services\Interfaces\AppointmentServiceInterface;
use App\Services\Interfaces\BookingAvailabilityServiceInterface;
use App\Services\Interfaces\BranchMenuServiceInterface;
use App\Services\Interfaces\PublicBookingServiceInterface;
use App\Support\BranchContext;
use App\Support\SalonTime;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * The website's guest "request an appointment" flow. Every request is for
 * one specific branch: the guest picks it (or it's implied when the salon
 * has a single active branch), and the request's BranchContext is focused
 * on it for the rest of the call — so the chosen staff member must work
 * there, the branch's own opening hours apply, and the booking is filed
 * under that branch.
 *
 * Instant till checkouts live in PosService now — behind a Branch Admin's
 * login, not on this unauthenticated surface.
 */
final class PublicBookingService implements PublicBookingServiceInterface
{
    public function __construct(
        private readonly CustomerRepositoryInterface $customers,
        private readonly ServiceRepositoryInterface $services,
        private readonly StaffRepositoryInterface $staff,
        private readonly BookingAvailabilityServiceInterface $availability,
        private readonly AppointmentServiceInterface $appointments,
        private readonly BranchContext $branchContext,
        private readonly BranchMenuServiceInterface $branchMenu,
    ) {}

    public function checkAvailability(string $serviceUuid, ?string $staffUuid, string $scheduledAt, ?string $branchUuid = null): void
    {
        $branch = $this->enterBranch($branchUuid);
        $service = $this->findService($serviceUuid);
        $this->branchMenu->assertOffered($service, $branch);
        $staff = $staffUuid ? $this->findStaff($staffUuid, $branch) : null;

        $scheduled = SalonTime::parse($scheduledAt);
        $ends = $scheduled->copy()->addMinutes($service->durationForScheduling());

        $this->assertWithinBusinessHours($branch, $scheduled);
        $this->availability->assertBookable($service, $staff, $scheduled, $ends);
    }

    public function book(array $data): Collection
    {
        $branch = $this->enterBranch($data['branch_uuid'] ?? null);

        if (! empty($data['staff_uuid'])) {
            $this->findStaff($data['staff_uuid'], $branch);
        }

        return DB::transaction(function () use ($data, $branch): Collection {
            $customer = $this->findOrCreateCustomer($data['name'], $data['phone'], $data['email'] ?? null);
            $cursor = SalonTime::parse($data['scheduled_at']);
            $this->assertWithinBusinessHours($branch, $cursor);
            $serviceUuids = $data['service_uuids'];
            $bookings = new Collection;

            foreach ($serviceUuids as $serviceUuid) {
                $service = $this->findService($serviceUuid);

                $siblingNames = collect($serviceUuids)
                    ->reject(fn (string $uuid) => $uuid === $serviceUuid)
                    ->map(fn (string $uuid) => $this->findService($uuid)->name)
                    ->implode(', ');

                $notes = trim(implode(' ', array_filter([
                    $data['notes'] ?? null,
                    $siblingNames !== '' ? "(Booked together with: {$siblingNames})" : null,
                ])));

                $booking = $this->appointments->book([
                    'branch_uuid' => $branch->uuid,
                    'customer_uuid' => $customer->uuid,
                    'service_uuid' => $serviceUuid,
                    'staff_uuid' => $data['staff_uuid'] ?? null,
                    'scheduled_at' => $cursor->toIso8601String(),
                    'notes' => $notes !== '' ? $notes : null,
                ], null);

                $bookings->push($booking);
                $cursor = $cursor->copy()->addMinutes($service->durationForScheduling());
            }

            return $bookings;
        });
    }

    /**
     * Resolves the branch a guest request is for and focuses the request on
     * it. Only active branches take bookings; with no branch given, the
     * single active branch is assumed (a one-branch salon's site never shows
     * a branch picker at all).
     */
    private function enterBranch(?string $branchUuid): Branch
    {
        if ($branchUuid) {
            $branch = Branch::query()->active()->where('uuid', $branchUuid)->first()
                ?? throw ValidationException::withMessages([
                    'branch_uuid' => ['This branch is not taking bookings right now. Please choose another branch.'],
                ]);
        } else {
            $active = Branch::query()->active()->limit(2)->get();
            if ($active->count() !== 1) {
                throw ValidationException::withMessages(['branch_uuid' => ['Please choose a branch.']]);
            }
            $branch = $active->first();
        }

        $this->branchContext->set($branch);

        return $branch;
    }

    /**
     * Only the guest-facing request flow is restricted to opening hours —
     * PosService's till checkout deliberately isn't (rejecting a real sale
     * because the clock ticked past closing mid-checkout would be wrong).
     * Uses the branch's own hours, falling back to the salon-wide ones.
     */
    private function assertWithinBusinessHours(Branch $branch, Carbon $scheduledAt): void
    {
        $hours = $branch->effectiveBusinessHours();
        $dayKey = strtolower($scheduledAt->format('l'));
        $day = $hours[$dayKey] ?? null;

        if (! $day || ($day['closed'] ?? false)) {
            throw ValidationException::withMessages([
                'scheduled_at' => ["{$branch->name} is closed on {$scheduledAt->format('l')}s. Please choose a different date."],
            ]);
        }

        $time = $scheduledAt->format('H:i');
        if ($time < $day['open'] || $time >= $day['close']) {
            throw ValidationException::withMessages([
                'scheduled_at' => ["That's outside {$branch->name}'s opening hours ({$day['open']}\xe2\x80\x93{$day['close']}). Please choose a time within opening hours."],
            ]);
        }
    }

    private function findOrCreateCustomer(string $name, string $phone, ?string $email): Customer
    {
        $existing = $this->customers->findByPhone($phone);
        if ($existing) {
            return $existing;
        }

        /** @var Customer */
        return $this->customers->create([
            'name' => $name,
            'phone' => $phone,
            'email' => $email,
            'status' => CustomerStatus::Active->value,
            'membership_tier' => MembershipTier::None->value,
        ]);
    }

    private function findService(string $uuid): Service
    {
        return $this->services->findByUuid($uuid)
            ?? throw (new ModelNotFoundException)->setModel(Service::class, [$uuid]);
    }

    /** Scoped to the focused branch by BranchScope — another branch's stylist simply isn't found. */
    private function findStaff(string $uuid, Branch $branch): Staff
    {
        return $this->staff->findByUuid($uuid)
            ?? throw ValidationException::withMessages([
                'staff_uuid' => ["That team member doesn't work at {$branch->name}. Please choose someone from this branch, or any available."],
            ]);
    }
}
