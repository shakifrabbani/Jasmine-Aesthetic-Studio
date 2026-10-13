<?php

declare(strict_types=1);

namespace App\Services;

use App\Enums\BookingStatus;
use App\Enums\CustomerStatus;
use App\Enums\InvoicePaymentStatus;
use App\Enums\InvoiceSource;
use App\Enums\MembershipTier;
use App\Enums\PaymentMethod;
use App\Enums\PaymentTransactionStatus;
use App\Enums\StaffStatus;
use App\Models\Booking;
use App\Models\Customer;
use App\Models\Expense;
use App\Models\Invoice;
use App\Models\InvoiceItem;
use App\Models\Payment;
use App\Models\Scopes\BranchScope;
use App\Models\Service;
use App\Models\Staff;
use App\Models\StaffAttendance;
use App\Models\User;
use App\Repositories\Interfaces\CustomerRepositoryInterface;
use App\Repositories\Interfaces\ServiceRepositoryInterface;
use App\Services\Interfaces\AppointmentServiceInterface;
use App\Services\Interfaces\BranchMenuServiceInterface;
use App\Services\Interfaces\InvoiceServiceInterface;
use App\Services\Interfaces\PaymentServiceInterface;
use App\Services\Interfaces\PosServiceInterface;
use App\Support\BranchContext;
use App\Support\SalonTime;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;

/**
 * Everything here runs inside the request's branch (RequireBranchContext
 * guarantees there is one), so the bookings, invoice and payment a sale
 * creates are all filed under that branch, and summary() only ever sees
 * that branch's numbers.
 */
final class PosService implements PosServiceInterface
{
    /** Shared customer record for anonymous counter sales (no name/phone taken). */
    private const string WALK_IN_NAME = 'Walk-in Customer';

    private const string WALK_IN_PHONE = '0000000000';

    public function __construct(
        private readonly CustomerRepositoryInterface $customers,
        private readonly ServiceRepositoryInterface $services,
        private readonly AppointmentServiceInterface $appointments,
        private readonly InvoiceServiceInterface $invoices,
        private readonly PaymentServiceInterface $payments,
        private readonly BranchContext $branchContext,
        private readonly BranchMenuServiceInterface $branchMenu,
    ) {}

    public function checkout(array $data, User $actor): array
    {
        if ($issued = $this->alreadyIssued($data)) {
            return [
                'bookings' => Booking::query()->where('invoice_id', $issued->getKey())->orderBy('id')->pluck('uuid')
                    ->map(fn (string $uuid) => $this->appointments->find($uuid)),
                'invoice' => $this->invoices->find($issued->uuid),
            ];
        }

        $branch = $this->branchContext->branch();
        $lines = $this->resolveServiceLines($data);
        $customLines = array_map(fn (array $item) => [
            'description' => $item['description'],
            'unit_price' => round((float) $item['unit_price'], 2),
        ], $data['custom_items'] ?? []);

        $subtotal = round(
            array_sum(array_column($lines, 'unit_price')) + array_sum(array_column($customLines, 'unit_price')),
            2,
        );
        $discount = $this->discountFor($subtotal, $data);

        if ($subtotal - $discount <= 0) {
            throw ValidationException::withMessages([
                'discount_amount' => ['The bill total must be greater than zero after the discount.'],
            ]);
        }

        // Spread a bill-level discount across the service lines in proportion
        // to their price, so each completed booking's price — which Finance
        // and staff-performance revenue are summed from — reflects what was
        // actually charged, not the pre-discount catalogue price.
        $ratio = $subtotal > 0 ? ($subtotal - $discount) / $subtotal : 1.0;
        $charged = $this->discountedPrices(array_column($lines, 'unit_price'), $ratio);

        return DB::transaction(function () use ($data, $actor, $branch, $lines, $customLines, $discount, $charged): array {
            $customer = $this->resolveCustomer($data);
            $cursor = isset($data['scheduled_at']) ? SalonTime::parse($data['scheduled_at']) : Carbon::now();
            $bookings = new Collection;
            $items = [];

            foreach ($lines as $i => $line) {
                /** @var Service $service */
                $service = $line['service'];

                // enforceAvailability: false — this is a sale for a service
                // that's already been done, so the staff member's working
                // hours/existing bookings must never block it.
                $booking = $this->appointments->book([
                    'branch_uuid' => $branch->uuid,
                    'customer_uuid' => $customer->uuid,
                    'service_uuid' => $service->uuid,
                    'staff_uuid' => $data['staff_uuid'] ?? null,
                    'scheduled_at' => $cursor->toIso8601String(),
                    'notes' => $data['notes'] ?? null,
                    'price' => $charged[$i],
                ], $actor, enforceAvailability: false);
                $bookings->push($this->appointments->complete($booking->uuid, $actor));

                $items[] = [
                    'description' => $service->name,
                    'service_id' => $service->id,
                    'quantity' => 1,
                    'unit_price' => $line['unit_price'],
                ];

                $cursor = $cursor->copy()->addMinutes($service->durationForScheduling());
            }

            // Free-text lines with no linked service (e.g. a retail product) —
            // invoice only: nothing to schedule, so no booking.
            foreach ($customLines as $customLine) {
                $items[] = [
                    'description' => $customLine['description'],
                    'service_id' => null,
                    'quantity' => 1,
                    'unit_price' => $customLine['unit_price'],
                ];
            }

            $invoice = $this->invoices->create(
                [
                    'branch_uuid' => $branch->uuid,
                    'customer_uuid' => $customer->uuid,
                    'booking_uuid' => $bookings->first()?->uuid,
                    'source' => InvoiceSource::Kiosk->value,
                    'idempotency_key' => $data['idempotency_key'] ?? null,
                    'issue_date' => now()->toDateString(),
                    'discount_amount' => $discount,
                    'notes' => $data['notes'] ?? null,
                ],
                $items,
                $actor,
            );

            // Link every line's booking to the bill — that's how a later void
            // finds (and cancels) all of them, not just the first.
            Booking::query()->whereIn('id', $bookings->pluck('id'))->update(['invoice_id' => $invoice->id]);

            // Paid at the counter the moment the bill prints — recorded as a
            // real Payment (same ledger/audit trail as every other paid
            // invoice) rather than by faking payment_status.
            $this->payments->record([
                'invoice_uuid' => $invoice->uuid,
                'amount' => (float) $invoice->total,
                'method' => $data['payment_method'] ?? PaymentMethod::Cash->value,
                'reference' => $data['payment_reference'] ?? null,
            ], $actor);

            return ['bookings' => $bookings, 'invoice' => $this->invoices->find($invoice->uuid)];
        });
    }

    public function summary(?string $date = null): array
    {
        $day = ($date ? Carbon::parse($date) : Carbon::today())->toDateString();

        // Voided bills stay listed in Invoices but never count as sales.
        $invoices = fn (): Builder => Invoice::query()
            ->whereDate('issue_date', $day)
            ->where('payment_status', '!=', InvoicePaymentStatus::Cancelled->value);
        $payments = fn (): Builder => Payment::query()->whereDate('paid_at', $day);

        $byMethod = $payments()
            ->where('status', PaymentTransactionStatus::Completed->value)
            ->toBase()
            ->selectRaw('method, SUM(amount) as total, COUNT(*) as count')
            ->groupBy('method')
            ->get()
            ->keyBy('method');

        $byStatus = Booking::query()
            ->whereDate('scheduled_at', $day)
            ->toBase()
            ->selectRaw('status, COUNT(*) as total')
            ->groupBy('status')
            ->pluck('total', 'status');

        $collected = (float) $payments()->where('status', PaymentTransactionStatus::Completed->value)->sum('amount');
        $expenses = (float) Expense::query()->whereDate('date', $day)->sum('amount');

        // InvoiceItem has no branch column of its own — whereHas('invoice')
        // applies Invoice's branch scope, so these are this branch's lines.
        $topItems = InvoiceItem::query()
            ->whereHas('invoice', fn (Builder $q) => $q
                ->whereDate('issue_date', $day)
                ->where('payment_status', '!=', InvoicePaymentStatus::Cancelled->value))
            ->toBase()
            ->selectRaw('description, SUM(quantity) as quantity, SUM(amount) as revenue')
            ->groupBy('description')
            ->orderByDesc('revenue')
            ->limit(5)
            ->get();

        $recent = Invoice::query()
            ->whereDate('issue_date', $day)
            ->with('customer:id,uuid,name,phone')
            ->latest()
            ->limit(8)
            ->get();

        return [
            'date' => $day,
            'branch' => $this->branchContext->branch()?->only(['uuid', 'name', 'code']),
            'sales_total' => (float) $invoices()->sum('total'),
            'discount_total' => (float) $invoices()->sum('discount_amount'),
            'invoice_count' => $invoices()->count(),
            'collected_total' => $collected,
            'refunded_total' => (float) $payments()->where('status', PaymentTransactionStatus::Refunded->value)->sum('amount'),
            'expenses_total' => $expenses,
            'net_cash' => round($collected - $expenses, 2),
            'by_method' => collect(PaymentMethod::cases())->map(fn (PaymentMethod $method) => [
                'method' => $method->value,
                'label' => $method->label(),
                'amount' => (float) ($byMethod[$method->value]->total ?? 0),
                'count' => (int) ($byMethod[$method->value]->count ?? 0),
            ])->all(),
            'appointments' => collect(BookingStatus::cases())
                ->mapWithKeys(fn (BookingStatus $status) => [$status->value => (int) ($byStatus[$status->value] ?? 0)])
                ->put('total', (int) $byStatus->sum())
                ->all(),
            'top_items' => $topItems->map(fn ($row) => [
                'description' => $row->description,
                'quantity' => (int) $row->quantity,
                'revenue' => (float) $row->revenue,
            ])->all(),
            'recent_sales' => $recent->map(fn (Invoice $invoice) => [
                'uuid' => $invoice->uuid,
                'invoice_number' => $invoice->invoice_number,
                'customer' => $invoice->customer?->name,
                'total' => (float) $invoice->total,
                'payment_status' => $invoice->payment_status->value,
                'payment_method' => $invoice->payment_method,
                'created_at' => $invoice->created_at,
            ])->all(),
        ];
    }

    public function book(array $data, User $actor): Collection
    {
        $branch = $this->branchContext->branch();

        return DB::transaction(function () use ($data, $actor, $branch): Collection {
            $customer = $this->resolveCustomer($data);
            $cursor = SalonTime::parse($data['scheduled_at']);
            $bookings = new Collection;

            foreach ($data['service_uuids'] as $serviceUuid) {
                $service = $this->services->findByUuid($serviceUuid)
                    ?? throw (new ModelNotFoundException)->setModel(Service::class, [$serviceUuid]);

                $booking = $this->appointments->book([
                    'branch_uuid' => $branch->uuid,
                    'customer_uuid' => $customer->uuid,
                    'service_uuid' => $service->uuid,
                    'staff_uuid' => $data['staff_uuid'] ?? null,
                    'scheduled_at' => $cursor->toIso8601String(),
                    'notes' => $data['notes'] ?? null,
                ], $actor);

                $bookings->push($this->appointments->approve($booking->uuid, $actor));
                $cursor = $cursor->copy()->addMinutes($service->durationForScheduling());
            }

            return $bookings;
        });
    }

    public function checkoutAppointment(string $appointmentUuid, array $data, User $actor): array
    {
        $booking = $this->appointments->find($appointmentUuid);

        if (($issued = $this->alreadyIssued($data)) && (int) $issued->booking_id === (int) $booking->getKey()) {
            return ['booking' => $booking, 'invoice' => $this->invoices->find($issued->uuid)];
        }

        if (in_array($booking->status, [BookingStatus::Cancelled, BookingStatus::Rejected, BookingStatus::NoShow], true)) {
            throw ValidationException::withMessages([
                'appointment' => ["This appointment is {$booking->status->label()} — it can't be checked out."],
            ]);
        }

        $existing = Invoice::query()->where('booking_id', $booking->getKey())->value('invoice_number');
        if ($existing) {
            throw ValidationException::withMessages([
                'appointment' => ["This appointment was already checked out on invoice {$existing}."],
            ]);
        }

        $servicePrice = round(isset($data['price']) && $data['price'] !== null ? (float) $data['price'] : (float) $booking->price, 2);
        $customLines = array_map(fn (array $item) => [
            'description' => $item['description'],
            'unit_price' => round((float) $item['unit_price'], 2),
        ], $data['custom_items'] ?? []);

        $subtotal = round($servicePrice + array_sum(array_column($customLines, 'unit_price')), 2);
        $discount = $this->discountFor($subtotal, $data);

        if ($subtotal - $discount <= 0) {
            throw ValidationException::withMessages([
                'discount_amount' => ['The bill total must be greater than zero after the discount.'],
            ]);
        }

        $ratio = $subtotal > 0 ? ($subtotal - $discount) / $subtotal : 1.0;

        return DB::transaction(function () use ($booking, $data, $actor, $servicePrice, $customLines, $discount, $ratio): array {
            // Keep the booking's revenue snapshot equal to what was charged
            // for the service, same reasoning as checkout().
            Booking::query()->whereKey($booking->getKey())->update(['price' => round($servicePrice * $ratio, 2)]);

            if ($booking->status !== BookingStatus::Completed) {
                $booking = $this->appointments->complete($booking->uuid, $actor);
            }

            $items = [[
                'description' => $booking->service->name,
                'service_id' => $booking->service_id,
                'quantity' => 1,
                'unit_price' => $servicePrice,
            ]];
            foreach ($customLines as $line) {
                $items[] = ['description' => $line['description'], 'service_id' => null, 'quantity' => 1, 'unit_price' => $line['unit_price']];
            }

            $invoice = $this->invoices->create(
                [
                    'customer_uuid' => $booking->customer->uuid,
                    'booking_uuid' => $booking->uuid,
                    'source' => InvoiceSource::Kiosk->value,
                    'idempotency_key' => $data['idempotency_key'] ?? null,
                    'issue_date' => now()->toDateString(),
                    'discount_amount' => $discount,
                    'notes' => $booking->notes,
                ],
                $items,
                $actor,
            );

            Booking::query()->whereKey($booking->getKey())->update(['invoice_id' => $invoice->id]);

            $this->payments->record([
                'invoice_uuid' => $invoice->uuid,
                'amount' => (float) $invoice->total,
                'method' => $data['payment_method'] ?? PaymentMethod::Cash->value,
                'reference' => $data['payment_reference'] ?? null,
            ], $actor);

            return [
                'booking' => $this->appointments->find($booking->uuid),
                'invoice' => $this->invoices->find($invoice->uuid),
            ];
        });
    }

    public function team(?string $date = null): array
    {
        $day = ($date ? Carbon::parse($date) : Carbon::today())->toDateString();

        $staff = Staff::query()
            ->whereIn('status', [StaffStatus::Active->value, StaffStatus::OnLeave->value])
            ->orderBy('display_order')
            ->orderBy('name')
            ->get();

        $attendance = StaffAttendance::query()->whereDate('date', $day)->get()->keyBy('staff_id');

        $appointments = Booking::query()
            ->whereDate('scheduled_at', $day)
            ->whereNotIn('status', [BookingStatus::Cancelled->value, BookingStatus::Rejected->value])
            ->toBase()
            ->selectRaw('staff_id, COUNT(*) as total')
            ->groupBy('staff_id')
            ->pluck('total', 'staff_id');

        return $staff->map(fn (Staff $member) => [
            'uuid' => $member->uuid,
            'name' => $member->name,
            'designation' => $member->designation,
            'specialization' => $member->specialization,
            'phone' => $member->phone,
            'photo_url' => $member->photo_path ? Storage::disk('public')->url($member->photo_path) : null,
            'status' => $member->status->value,
            'appointments' => (int) ($appointments[$member->id] ?? 0),
            'attendance' => ($mark = $attendance->get($member->id)) ? [
                'status' => $mark->status->value,
                'check_in' => $mark->check_in ? substr((string) $mark->check_in, 0, 5) : null,
                'check_out' => $mark->check_out ? substr((string) $mark->check_out, 0, 5) : null,
            ] : null,
        ])->values()->all();
    }

    /**
     * @return array<int, array{service: Service, unit_price: float}>
     */
    private function resolveServiceLines(array $data): array
    {
        $prices = $data['service_prices'] ?? [];
        $lines = [];
        $branch = $this->branchContext->branch();

        foreach (array_values($data['service_uuids'] ?? []) as $i => $uuid) {
            $service = $this->services->findByUuid($uuid)
                ?? throw (new ModelNotFoundException)->setModel(Service::class, [$uuid]);

            if ($branch) {
                $this->branchMenu->assertOffered($service, $branch);
            }

            // Optional per-line price override from the till (null/absent =
            // this branch's price for the service, sale price first).
            $override = isset($prices[$i]) && $prices[$i] !== null ? (float) $prices[$i] : null;

            $lines[] = [
                'service' => $service,
                'unit_price' => round($override ?? ($branch ? $this->branchMenu->priceAt($service, $branch) : $service->effectivePrice()), 2),
            ];
        }

        return $lines;
    }

    /**
     * The bill this exact sale already produced, when the till is repeating
     * a checkout whose reply it never received (same idempotency key). A key
     * is only ever honoured for the branch that used it: presented at any
     * other branch it is refused, so a till can never be handed — or even
     * learn the number of — another branch's bill.
     */
    private function alreadyIssued(array $data): ?Invoice
    {
        $key = $data['idempotency_key'] ?? null;
        if (! $key) {
            return null;
        }

        /** @var Invoice|null $invoice */
        $invoice = Invoice::withoutGlobalScope(BranchScope::class)->withTrashed()->where('idempotency_key', $key)->first();

        if ($invoice && (int) $invoice->branch_id !== $this->branchContext->id()) {
            throw ValidationException::withMessages(['idempotency_key' => ['This sale key has already been used. Start a new sale.']]);
        }

        if ($invoice?->trashed()) {
            throw ValidationException::withMessages([
                'idempotency_key' => ["This sale was already rung up as invoice {$invoice->invoice_number}, which has since been deleted. Start a new sale."],
            ]);
        }

        return $invoice;
    }

    /**
     * What each service line is charged once the bill discount is spread
     * over it. Every line is rounded to the cent and the last one absorbs
     * the rounding difference, so the bookings always add up to exactly the
     * services' share of the bill — never a cent over or under it.
     *
     * @param  array<int, float>  $prices
     * @return array<int, float>
     */
    private function discountedPrices(array $prices, float $ratio): array
    {
        $prices = array_values($prices);
        $target = round(array_sum($prices) * $ratio, 2);
        $charged = [];
        $allocated = 0.0;

        foreach ($prices as $i => $price) {
            $share = $i === count($prices) - 1
                ? max(0.0, round($target - $allocated, 2))
                : round($price * $ratio, 2);

            $charged[] = $share;
            $allocated += $share;
        }

        return $charged;
    }

    private function discountFor(float $subtotal, array $data): float
    {
        $discount = match (true) {
            isset($data['discount_amount']) && $data['discount_amount'] !== null => (float) $data['discount_amount'],
            isset($data['discount_percent']) && $data['discount_percent'] !== null => $subtotal * (float) $data['discount_percent'] / 100,
            default => 0.0,
        };

        return round(min(max(0.0, $discount), $subtotal), 2);
    }

    private function resolveCustomer(array $data): Customer
    {
        $phone = trim((string) ($data['phone'] ?? ''));
        $name = trim((string) ($data['name'] ?? ''));

        if ($phone === '') {
            $phone = self::WALK_IN_PHONE;
            $name = self::WALK_IN_NAME;
        }

        $existing = $this->customers->findByPhone($phone);
        if ($existing) {
            return $existing;
        }

        /** @var Customer */
        return $this->customers->create([
            'name' => $name !== '' ? $name : self::WALK_IN_NAME,
            'phone' => $phone,
            'email' => $data['email'] ?? null,
            'status' => CustomerStatus::Active->value,
            'membership_tier' => MembershipTier::None->value,
        ]);
    }
}
