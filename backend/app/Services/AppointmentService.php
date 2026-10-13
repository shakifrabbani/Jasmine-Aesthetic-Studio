<?php

declare(strict_types=1);

namespace App\Services;

use App\Enums\BookingStatus;
use App\Enums\PaymentMethod;
use App\Enums\PaymentStatus;
use App\Events\BookingCancelled;
use App\Events\BookingConfirmed;
use App\Events\BookingRescheduled;
use App\Models\Booking;
use App\Models\Customer;
use App\Models\Invoice;
use App\Models\Service;
use App\Models\Staff;
use App\Models\User;
use App\Notifications\AppointmentReminderNotification;
use App\Repositories\Interfaces\BookingRepositoryInterface;
use App\Repositories\Interfaces\CustomerRepositoryInterface;
use App\Repositories\Interfaces\ServiceRepositoryInterface;
use App\Repositories\Interfaces\StaffRepositoryInterface;
use App\Services\Interfaces\ActivityLogServiceInterface;
use App\Services\Interfaces\AppointmentServiceInterface;
use App\Services\Interfaces\BookingAvailabilityServiceInterface;
use App\Services\Interfaces\BranchMenuServiceInterface;
use App\Services\Interfaces\InvoiceServiceInterface;
use App\Services\Interfaces\PaymentServiceInterface;
use App\Support\BranchContext;
use App\Support\SalonTime;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use RuntimeException;

/**
 * "Invoice" and "Payment" are deliberately columns on `bookings`, not a
 * separate invoices table — same reasoning the Dashboard module settled on
 * for booking.price: one booking = one invoice, and a join table for a 1:1
 * relationship buys nothing here. An invoice number is minted the first
 * time a booking is either completed or paid, whichever happens first, and
 * is then stable.
 *
 * That holds only until an appointment is billed. Once a real Invoice exists
 * for it (completed from the admin panel, or checked out at the till) the
 * invoice is the ledger: these columns just mirror it (InvoiceService::
 * syncBookingPayments()), and recordPayment() takes the money as a real
 * Payment against that invoice rather than flipping a flag here.
 *
 * Every write that touches `scheduled_at`/`staff_id` goes through
 * BookingAvailabilityService::assertBookable() inside a DB transaction that
 * first row-locks the target staff member — see book()'s docblock for why
 * that specific lock is what actually closes the double-booking race, not
 * just the overlap query on its own.
 */
final class AppointmentService implements AppointmentServiceInterface
{
    /** 1 reward point per 10 currency units spent, awarded once on completion. */
    private const int POINTS_PER_CURRENCY_UNIT = 10;

    public function __construct(
        private readonly BookingRepositoryInterface $repository,
        private readonly ServiceRepositoryInterface $serviceRepository,
        private readonly StaffRepositoryInterface $staffRepository,
        private readonly CustomerRepositoryInterface $customerRepository,
        private readonly BookingAvailabilityServiceInterface $availability,
        private readonly ActivityLogServiceInterface $activityLog,
        private readonly InvoiceServiceInterface $invoices,
        private readonly PaymentServiceInterface $payments,
        private readonly BranchContext $branchContext,
        private readonly BranchMenuServiceInterface $branchMenu,
    ) {}

    public function list(int $perPage = 15): LengthAwarePaginator
    {
        return $this->repository->paginate($perPage);
    }

    public function find(string $uuid): Booking
    {
        return $this->repository->findByUuid($uuid)
            ?? throw (new ModelNotFoundException)->setModel(Booking::class, [$uuid]);
    }

    /**
     * Locking the *staff row* (not just querying existing bookings) is what
     * actually prevents two concurrent requests from both booking the same
     * first-ever slot for that staff member: an overlap query alone only
     * blocks a second request if a conflicting row already exists to lock,
     * but two transactions racing to insert the *same new* slot would both
     * see zero conflicts and both succeed without it. Locking the staff row
     * up front serializes every booking attempt against that staff member,
     * so the second transaction's overlap check runs only after the first
     * has committed (or rolled back).
     */
    public function book(array $data, ?User $actor, bool $enforceAvailability = true): Booking
    {
        $customer = $this->customerRepository->findByUuid($data['customer_uuid'])
            ?? throw (new ModelNotFoundException)->setModel(Customer::class, [$data['customer_uuid']]);
        $service = $this->serviceRepository->findByUuid($data['service_uuid'])
            ?? throw (new ModelNotFoundException)->setModel(Service::class, [$data['service_uuid']]);
        $staff = $this->resolveStaff($data['staff_uuid'] ?? null);
        // The appointment lives at the branch its staff member works at (or
        // the request's branch when no one is assigned yet).
        $branch = $this->branchContext->resolveForWrite($data['branch_uuid'] ?? null, $staff?->branch_id);
        // Only what this branch offers, at this branch's price.
        $this->branchMenu->assertOffered($service, $branch);
        $price = $data['price'] ?? $this->branchMenu->priceAt($service, $branch);
        $scheduledAt = SalonTime::parse($data['scheduled_at']);
        $endsAt = $scheduledAt->copy()->addMinutes($service->durationForScheduling());

        $booking = DB::transaction(function () use ($customer, $service, $staff, $branch, $scheduledAt, $endsAt, $data, $enforceAvailability, $price): Booking {
            if ($enforceAvailability) {
                $this->lockStaffRow($staff);
                $this->availability->assertBookable($service, $staff, $scheduledAt, $endsAt);
            }

            return $this->repository->create([
                'branch_id' => $branch->getKey(),
                'customer_id' => $customer->id,
                'service_id' => $service->id,
                'staff_id' => $staff?->id,
                'scheduled_at' => $scheduledAt,
                'ends_at' => $endsAt,
                // Snapshot at booking time — a later price change shouldn't
                // reprice an appointment already on the books. An explicit
                // `price` in $data wins (till custom price); otherwise what the
                // client pays for this service at this branch.
                'price' => $price,
                'status' => BookingStatus::Pending->value,
                'payment_status' => PaymentStatus::Unpaid->value,
                'notes' => $data['notes'] ?? null,
            ]);
        });

        $this->activityLog->log($actor, 'booking.created', "New appointment booked for \"{$customer->name}\"", $booking);

        return $this->find($booking->uuid);
    }

    public function update(string $uuid, array $data, ?User $actor): Booking
    {
        $existing = $this->find($uuid);

        $service = ! empty($data['service_uuid'])
            ? ($this->serviceRepository->findByUuid($data['service_uuid'])
                ?? throw (new ModelNotFoundException)->setModel(Service::class, [$data['service_uuid']]))
            : $existing->service;

        $staff = array_key_exists('staff_uuid', $data)
            ? $this->resolveStaff($data['staff_uuid'])
            : $existing->staff;
        $this->assertStaffWorksAtBranch($staff, $existing);

        $serviceChanged = $service->getKey() !== $existing->service_id;
        if ($serviceChanged) {
            $this->branchMenu->assertOffered($service, $existing->branch);
        }
        // Changing the service reprices it for the branch; moving the time or
        // staff keeps the price the client was quoted.
        $price = $serviceChanged ? $this->branchMenu->priceAt($service, $existing->branch) : $existing->price;

        $scheduledAt = SalonTime::parse($data['scheduled_at']);
        $endsAt = $scheduledAt->copy()->addMinutes($service->durationForScheduling());

        $booking = DB::transaction(function () use ($existing, $service, $staff, $scheduledAt, $endsAt, $data, $price): Booking {
            $this->lockStaffRow($staff);
            $this->availability->assertBookable($service, $staff, $scheduledAt, $endsAt, excludeBookingId: $existing->getKey());

            return $this->repository->updateByUuid($existing->uuid, [
                'service_id' => $service->id,
                'staff_id' => $staff?->id,
                'scheduled_at' => $scheduledAt,
                'ends_at' => $endsAt,
                'price' => $price,
                'notes' => $data['notes'] ?? null,
            ]);
        });

        $this->activityLog->log($actor, 'booking.updated', "Appointment {$booking->reference} was updated", $booking);

        return $booking;
    }

    /**
     * A narrower, purpose-built sibling of update() — only ever moves the
     * time, keeping the same service/staff/price, so the calendar's
     * drag-and-drop and the list page's "Reschedule" action don't have to
     * round-trip the whole edit form just to change a datetime.
     */
    public function reschedule(string $uuid, string $newScheduledAt, ?User $actor): Booking
    {
        $existing = $this->find($uuid);
        $previousScheduledAt = $existing->scheduled_at;
        $scheduledAt = SalonTime::parse($newScheduledAt);
        $duration = $previousScheduledAt->diffInMinutes($existing->ends_at);
        $endsAt = $scheduledAt->copy()->addMinutes($duration);
        $staff = $existing->staff;

        $booking = DB::transaction(function () use ($existing, $staff, $scheduledAt, $endsAt): Booking {
            $this->lockStaffRow($staff);
            $this->availability->assertBookable($existing->service, $staff, $scheduledAt, $endsAt, excludeBookingId: $existing->getKey());

            return $this->repository->updateByUuid($existing->uuid, [
                'scheduled_at' => $scheduledAt,
                'ends_at' => $endsAt,
            ]);
        });

        $this->activityLog->log($actor, 'booking.rescheduled', "Appointment {$booking->reference} was rescheduled", $booking);
        BookingRescheduled::dispatch($booking, $previousScheduledAt);

        return $booking;
    }

    public function approve(string $uuid, ?User $actor): Booking
    {
        $booking = $this->repository->updateByUuid($uuid, ['status' => BookingStatus::Approved->value]);

        $this->activityLog->log($actor, 'booking.approved', "Appointment {$booking->reference} was approved", $booking);
        BookingConfirmed::dispatch($booking);

        return $booking;
    }

    public function reject(string $uuid, ?string $reason, ?User $actor): Booking
    {
        $booking = $this->repository->updateByUuid($uuid, ['status' => BookingStatus::Rejected->value]);

        $suffix = $reason ? " ({$reason})" : '';
        $this->activityLog->log($actor, 'booking.rejected', "Appointment {$booking->reference} was rejected{$suffix}", $booking);
        BookingCancelled::dispatch($booking, $reason);

        return $booking;
    }

    public function cancel(string $uuid, ?string $reason, ?User $actor): Booking
    {
        $booking = $this->repository->updateByUuid($uuid, ['status' => BookingStatus::Cancelled->value]);

        $suffix = $reason ? " ({$reason})" : '';
        $this->activityLog->log($actor, 'booking.cancelled', "Appointment {$booking->reference} was cancelled{$suffix}", $booking);
        BookingCancelled::dispatch($booking, $reason);

        return $booking;
    }

    public function complete(string $uuid, ?User $actor): Booking
    {
        $booking = $this->find($uuid);
        $wasAlreadyCompleted = $booking->status === BookingStatus::Completed;

        $update = ['status' => BookingStatus::Completed->value];
        if (! $booking->invoice_number) {
            $update['invoice_number'] = $this->generateInvoiceNumber();
        }

        $booking = $this->repository->updateByUuid($uuid, $update);

        // Only award once — re-completing an already-completed booking
        // (e.g. a duplicate click) must not double-pay points.
        if (! $wasAlreadyCompleted && $booking->customer) {
            $this->awardRewardPoints($booking);
        }

        $this->activityLog->log($actor, 'booking.completed', "Appointment {$booking->reference} marked as completed", $booking);

        return $this->find($uuid);
    }

    public function completeAndInvoice(string $uuid, ?User $actor): Booking
    {
        $booking = $this->complete($uuid, $actor);

        if ($booking->customer && ! $this->billFor($booking)) {
            $invoice = $this->invoices->create(
                [
                    'customer_uuid' => $booking->customer->uuid,
                    'booking_uuid' => $booking->uuid,
                    'issue_date' => now()->toDateString(),
                ],
                [[
                    'description' => $booking->service->name,
                    'quantity' => 1,
                    'unit_price' => (float) $booking->price,
                ]],
                $actor,
            );

            // Same link a till checkout makes — it's how the appointment
            // shows its bill's number and follows its payment status.
            Booking::query()->whereKey($booking->getKey())->update(['invoice_id' => $invoice->getKey()]);
            $booking = $this->find($uuid);
        }

        return $booking;
    }

    /**
     * A guest who never showed — distinct from `cancelled` (someone actively
     * called it off) for reporting purposes. No reward points, no refund
     * logic here; that stays a manual admin decision via recordPayment().
     */
    public function markNoShow(string $uuid, ?User $actor): Booking
    {
        $booking = $this->repository->updateByUuid($uuid, ['status' => BookingStatus::NoShow->value]);

        $this->activityLog->log($actor, 'booking.no_show', "Appointment {$booking->reference} marked as no-show", $booking);

        return $booking;
    }

    public function delete(string $uuid, ?User $actor): void
    {
        $booking = $this->find($uuid);

        $this->repository->deleteByUuid($uuid);

        $this->activityLog->log($actor, 'booking.deleted', "Appointment {$booking->reference} was deleted", $booking);
    }

    public function assignStaff(string $uuid, ?string $staffUuid, ?User $actor): Booking
    {
        $existing = $this->find($uuid);
        $staff = $this->resolveStaff($staffUuid);
        $this->assertStaffWorksAtBranch($staff, $existing);

        $booking = DB::transaction(function () use ($existing, $staff): Booking {
            $this->lockStaffRow($staff);
            $this->availability->assertBookable($existing->service, $staff, $existing->scheduled_at, $existing->ends_at, excludeBookingId: $existing->getKey());

            return $this->repository->updateByUuid($existing->uuid, ['staff_id' => $staff?->id]);
        });

        $description = $staff
            ? "\"{$staff->name}\" assigned to appointment {$booking->reference}"
            : "Staff unassigned from appointment {$booking->reference}";
        $this->activityLog->log($actor, 'booking.staff_assigned', $description, $booking);

        return $booking;
    }

    public function recordPayment(string $uuid, array $data, ?User $actor): Booking
    {
        $booking = $this->find($uuid);

        if ($invoice = $this->billFor($booking)) {
            return $this->payBill($booking, $invoice, $data, $actor);
        }

        $update = [
            'payment_status' => $data['payment_status'],
            'payment_method' => $data['payment_method'] ?? null,
        ];

        if ($data['payment_status'] === PaymentStatus::Paid->value) {
            $update['paid_at'] = Carbon::now();
            if (! $booking->invoice_number) {
                $update['invoice_number'] = $this->generateInvoiceNumber();
            }
        }

        $booking = $this->repository->updateByUuid($uuid, $update);

        $this->activityLog->log($actor, 'booking.payment_recorded', "Payment recorded for appointment {$booking->reference}", $booking);

        return $booking;
    }

    /**
     * "Mark as paid" on an appointment that already has a bill: the balance
     * is taken as a real Payment against that bill, so the invoice, the
     * day's takings and the appointment all agree. Anything other than
     * "paid" would rewrite the appointment behind the bill's back — refunds
     * and reversals belong on the invoice.
     */
    private function payBill(Booking $booking, Invoice $invoice, array $data, ?User $actor): Booking
    {
        if ($data['payment_status'] !== PaymentStatus::Paid->value) {
            throw ValidationException::withMessages([
                'payment_status' => ["This appointment is billed on invoice {$invoice->invoice_number} — refund or void it from Invoices instead."],
            ]);
        }

        if ($invoice->isVoided()) {
            throw ValidationException::withMessages([
                'payment_status' => ["Invoice {$invoice->invoice_number} is void — it can't take payments."],
            ]);
        }

        $remaining = $invoice->remainingAmount();
        if ($remaining > 0) {
            $this->payments->record([
                'invoice_uuid' => $invoice->uuid,
                'amount' => $remaining,
                'method' => $data['payment_method'] ?? PaymentMethod::Cash->value,
            ], $actor);
        }

        $booking = $this->find($booking->uuid);
        $this->activityLog->log($actor, 'booking.payment_recorded', "Payment recorded for appointment {$booking->reference}", $booking);

        return $booking;
    }

    /** The bill an appointment was charged on, if it has one. */
    private function billFor(Booking $booking): ?Invoice
    {
        return Invoice::query()
            ->where(fn (Builder $q) => $q->where('id', $booking->invoice_id)->orWhere('booking_id', $booking->getKey()))
            ->first();
    }

    public function sendReminder(string $uuid, ?User $actor): Booking
    {
        $booking = $this->find($uuid);

        if (! $booking->customer?->email) {
            throw new RuntimeException('This customer has no email on file — cannot send a reminder.');
        }

        Notification::route('mail', $booking->customer->email)
            ->notify(new AppointmentReminderNotification($booking));

        $booking = $this->repository->updateByUuid($uuid, ['reminder_sent_at' => Carbon::now()]);

        $this->activityLog->log($actor, 'booking.reminder_sent', "Reminder sent for appointment {$booking->reference}", $booking);

        return $booking;
    }

    /** @return array<int, array{start: string, end: string}> */
    public function availableSlots(string $staffUuid, string $serviceUuid, string $date): array
    {
        $staff = $this->staffRepository->findByUuid($staffUuid)
            ?? throw (new ModelNotFoundException)->setModel(Staff::class, [$staffUuid]);
        $service = $this->serviceRepository->findByUuid($serviceUuid)
            ?? throw (new ModelNotFoundException)->setModel(Service::class, [$serviceUuid]);

        return $this->availability->availableSlots($staff, $service, Carbon::parse($date));
    }

    public function calendar(?int $year = null, ?int $month = null): array
    {
        $now = Carbon::now();
        $year ??= $now->year;
        $month ??= $now->month;

        $bookings = $this->repository->forMonth($year, $month);

        return [
            'year' => $year,
            'month' => $month,
            'days' => $bookings->groupBy(fn (Booking $booking) => $booking->scheduled_at->format('Y-m-d')),
        ];
    }

    public function listForCustomer(string $customerUuid): Collection
    {
        $customer = $this->customerRepository->findByUuid($customerUuid)
            ?? throw (new ModelNotFoundException)->setModel(Customer::class, [$customerUuid]);

        return $this->repository->forCustomer($customer->id);
    }

    private function resolveStaff(?string $staffUuid): ?Staff
    {
        if (! $staffUuid) {
            return null;
        }

        return $this->staffRepository->findByUuid($staffUuid)
            ?? throw (new ModelNotFoundException)->setModel(Staff::class, [$staffUuid]);
    }

    /**
     * A booking can only be handed to someone who works at the booking's
     * branch. Branch Admins can't even see other branches' staff (BranchScope
     * 404s them first); this closes the same gap for a Super Admin working
     * across "All branches".
     */
    private function assertStaffWorksAtBranch(?Staff $staff, Booking $booking): void
    {
        if ($staff && $booking->branch_id !== null && (int) $staff->branch_id !== (int) $booking->branch_id) {
            throw ValidationException::withMessages([
                'staff_uuid' => ["{$staff->name} works at a different branch from this appointment."],
            ]);
        }
    }

    private function lockStaffRow(?Staff $staff): void
    {
        if ($staff) {
            Staff::query()->whereKey($staff->getKey())->lockForUpdate()->first();
        }
    }

    private function awardRewardPoints(Booking $booking): void
    {
        $points = intdiv((int) round((float) $booking->price), self::POINTS_PER_CURRENCY_UNIT);

        if ($points <= 0) {
            return;
        }

        $customer = $this->customerRepository->findByUuid($booking->customer->uuid);
        if (! $customer) {
            return;
        }

        $this->customerRepository->updateByUuid($customer->uuid, [
            'reward_points' => $customer->reward_points + $points,
        ]);
    }

    private function generateInvoiceNumber(): string
    {
        return 'INV-'.Str::upper(Str::random(8));
    }
}
