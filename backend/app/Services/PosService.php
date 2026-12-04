<?php

declare(strict_types=1);

namespace App\Services;

use App\Enums\ServiceStatus;
use App\Enums\BookingStatus;
use App\Enums\InvoicePaymentStatus;
use App\Enums\InvoiceSource;
use App\Enums\PaymentMethod;
use App\Enums\PaymentTransactionStatus;
use App\Enums\StaffStatus;
use App\Models\Booking;
use App\Models\Branch;
use App\Models\CashSession;
use App\Models\Coupon;
use App\Models\Customer;
use App\Models\Expense;
use App\Models\Invoice;
use App\Models\InvoiceItem;
use App\Models\Payment;
use App\Models\Product;
use App\Models\Scopes\BranchScope;
use App\Models\Service;
use App\Models\Staff;
use App\Models\StaffAttendance;
use App\Models\User;
use App\Repositories\Interfaces\CustomerRepositoryInterface;
use App\Repositories\Interfaces\ProductRepositoryInterface;
use App\Repositories\Interfaces\ServiceRepositoryInterface;
use App\Services\Interfaces\AppointmentServiceInterface;
use App\Services\Interfaces\BranchMenuServiceInterface;
use App\Services\Interfaces\CashRegisterServiceInterface;
use App\Services\Interfaces\CouponServiceInterface;
use App\Services\Interfaces\InvoiceServiceInterface;
use App\Services\Interfaces\PaymentServiceInterface;
use App\Services\Interfaces\PosServiceInterface;
use App\Services\Interfaces\ProductStockServiceInterface;
use App\Support\BranchContext;
use App\Support\DatabaseConflicts;
use App\Support\Like;
use App\Support\Money;
use App\Support\RecordedAt;
use App\Support\SalonTime;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/**
 * Everything here runs inside the request's branch (RequireBranchContext
 * guarantees there is one), so the bookings, invoice and payment a sale
 * creates are all filed under that branch, and summary() only ever sees
 * that branch's numbers.
 *
 * The server decides every figure on a bill. Prices come from this branch's
 * menu; the till may only change the price of an item in the open-price
 * category (Service::isPosPriceEditable()) — any other price it sends is
 * refused, not quietly replaced. A bill is made of menu items only: services
 * and deals, and products (a quantity each, at the branch's price, taken off
 * its stock). A coupon discounts the services on a bill, never its products.
 */
final class PosService implements PosServiceInterface
{
    public function __construct(
        private readonly CustomerRepositoryInterface $customers,
        private readonly ServiceRepositoryInterface $services,
        private readonly AppointmentServiceInterface $appointments,
        private readonly InvoiceServiceInterface $invoices,
        private readonly PaymentServiceInterface $payments,
        private readonly BranchContext $branchContext,
        private readonly BranchMenuServiceInterface $branchMenu,
        private readonly CouponServiceInterface $coupons,
        private readonly CashRegisterServiceInterface $cashRegister,
        private readonly ProductRepositoryInterface $products,
        private readonly ProductStockServiceInterface $stock,
    ) {}

    public function checkout(array $data, User $actor): array
    {
        // Retried whole when it collides with another till's sale; a retry
        // that finds this sale's key already used returns that bill.
        return DatabaseConflicts::retry(fn (): array => $this->attemptCheckout($data, $actor));
    }

    private function attemptCheckout(array $data, User $actor): array
    {
        if ($issued = $this->alreadyIssued($data)) {
            return [
                'bookings' => Booking::query()->where('invoice_id', $issued->getKey())->orderBy('id')->pluck('uuid')
                    ->map(fn (string $uuid) => $this->appointments->find($uuid)),
                'invoice' => $this->invoices->find($issued->uuid),
            ];
        }

        $branch = $this->branchContext->branch();
        $session = $this->cashRegister->forTransaction($data['cash_session_uuid'] ?? null);
        // A sale the till rang up while offline happened when the till says
        // (within limits), not when it reached the server.
        $offline = isset($data['offline_recorded_at']);
        $recordedAt = RecordedAt::parse($data['offline_recorded_at'] ?? null, 'offline_recorded_at');
        $review = [];
        $lines = $this->resolveServiceLines($data, $offline, $review);
        $productLines = $this->resolveProductLines($data, $offline, $review);
        // A coupon works on the services; products are sold at their price.
        $serviceSubtotal = round(array_sum(array_column($lines, 'unit_price')), 2);
        $subtotal = round($serviceSubtotal + array_sum(array_column($productLines, 'amount')), 2);

        // One transaction for the whole sale: the client, the coupon's use,
        // the bookings, the stock, the bill and its payment all land together
        // or not at all — a sale that fails leaves no client half-made, no
        // coupon used and no unit taken off the shelf.
        $result = DB::transaction(function () use ($data, $actor, $branch, $lines, $productLines, $serviceSubtotal, $subtotal, $session, $offline, $recordedAt, &$review): array {
            // The counter must still be open (or closing and expecting this sale).
            $session = $session ? $this->cashRegister->admit($session, $data['idempotency_key'] ?? null) : null;
            $customer = $this->resolveCustomer($data);
            $staff = $this->resolveStaff($data['staff_uuid'], $offline, $review);
            ['discount' => $discount, 'coupon' => $coupon] = $this->billDiscount($subtotal, $data, $branch, $customer, $this->couponLines($lines));

            // Spread a bill-level discount across the service lines in proportion
            // to their price, so each completed booking's price — which Finance
            // and staff-performance revenue are summed from — reflects what was
            // actually charged, not the pre-discount catalogue price. (A bill of
            // products alone has no service lines, and no coupon to spread.)
            $charged = $lines === []
                ? []
                // (Services that add up to nothing have nothing to spread a discount over: QA 2026-12-04, was a division by zero.)
                : $this->discountedPrices(array_column($lines, 'unit_price'), $serviceSubtotal > 0 ? ($serviceSubtotal - $discount) / $serviceSubtotal : 1.0);

            $cursor = isset($data['scheduled_at']) ? SalonTime::parse($data['scheduled_at']) : $recordedAt->copy();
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
                    'staff_uuid' => $staff->uuid,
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
                    'list_price' => $line['list_price'],
                ];

                $cursor = $cursor->copy()->addMinutes($service->durationForScheduling());
            }

            foreach ($productLines as $line) {
                /** @var Product $product */
                $product = $line['product'];

                $items[] = [
                    'description' => $product->name,
                    'product_id' => $product->getKey(),
                    'quantity' => $line['quantity'],
                    'unit_price' => $line['unit_price'],
                    'list_price' => $line['list_price'],
                ];
            }

            $invoice = $this->invoices->create(
                [
                    'branch_uuid' => $branch->uuid,
                    'customer_uuid' => $customer->uuid,
                    'booking_uuid' => $bookings->first()?->uuid,
                    'source' => InvoiceSource::Kiosk->value,
                    'idempotency_key' => $data['idempotency_key'] ?? null,
                    'issue_date' => $recordedAt->toDateString(),
                    'discount_amount' => $discount,
                    'notes' => $data['notes'] ?? null,
                    'cash_session_id' => $session?->getKey(),
                    'offline_recorded_at' => $offline ? $recordedAt : null,
                    'review_reason' => $this->reviewReason($review),
                    ...$this->servedBy($staff),
                    ...$this->couponColumns($coupon),
                ],
                $items,
                $actor,
            );

            // Link every line's booking to the bill — that's how a later void
            // finds (and cancels) all of them, not just the first.
            Booking::query()->whereIn('id', $bookings->pluck('id'))->update(['invoice_id' => $invoice->id]);

            // The products leave the shelf with the bill. Online, a product
            // that can't be covered refuses the whole sale; offline the client
            // already has the goods, so it is recorded and flagged.
            if ($productLines !== []) {
                $shortfalls = $this->stock->sell($invoice, $productLines, $actor, allowShortfall: $offline);

                if ($shortfalls !== []) {
                    $review = [...$review, ...$shortfalls];
                    Invoice::query()->whereKey($invoice->getKey())->update(['review_reason' => $this->reviewReason($review)]);
                }
            }

            if ($coupon) {
                $this->coupons->recordForInvoice($coupon, $invoice, $customer, $subtotal, $discount);
            }

            // What the client paid at the counter, recorded as a real Payment
            // in this counter's session at the moment it was received. Raising
            // the bill is not receiving money: a part-paid bill's rest is
            // collected later, in whichever session takes it.
            $this->takePayment($invoice, $data, $session, $recordedAt, $actor);

            return ['bookings' => $bookings, 'invoice' => $this->invoices->find($invoice->uuid)];
        });

        if ($session) {
            $this->cashRegister->finalizeIfComplete($session);
        }

        return $result;
    }

    public function outstandingInvoices(?string $search): Collection
    {
        $term = trim((string) $search);
        $digits = (string) preg_replace('/\D+/', '', $term);

        return Invoice::query()
            ->whereIn('payment_status', [InvoicePaymentStatus::Unpaid->value, InvoicePaymentStatus::PartiallyPaid->value])
            ->whereRaw('total > paid_amount')
            ->with('customer:id,uuid,name,phone')
            ->when($term !== '', fn (Builder $q) => $q->where(fn (Builder $w) => $w
                ->where('invoice_number', 'like', Like::contains($term))
                ->orWhereHas('customer', fn (Builder $c) => $c->where('name', 'like', Like::contains($term))
                    ->orWhere('phone', 'like', Like::contains($term))
                    // Only with digits typed — an empty pattern would match every client.
                    ->when($digits !== '', fn (Builder $p) => $p->orWhere('phone_normalized', 'like', Like::contains($digits))))))
            ->latest('issue_date')
            ->latest('id')
            ->limit(25)
            ->get();
    }

    public function collect(string $invoiceUuid, array $data, User $actor): array
    {
        // A repeated collection (the reply was lost, or an offline one syncing again).
        if ($existing = Payment::query()->where('client_uuid', $data['client_uuid'])->first()) {
            return ['payment' => $existing, 'invoice' => $this->invoices->find(Invoice::query()->whereKey($existing->invoice_id)->value('uuid'))];
        }

        $invoice = $this->invoices->find($invoiceUuid);
        $session = $this->cashRegister->forTransaction($data['cash_session_uuid'] ?? null);
        $receivedAt = RecordedAt::parse($data['offline_recorded_at'] ?? null, 'offline_recorded_at');

        $payment = DatabaseConflicts::retry(fn (): Payment => DB::transaction(function () use ($invoice, $data, $session, $receivedAt, $actor): Payment {
            // The same payment sent twice at once: the copy that lost the race returns the winner's.
            if ($existing = Payment::query()->where('client_uuid', $data['client_uuid'])->first()) {
                return $existing;
            }
            $session = $session ? $this->cashRegister->admit($session, $data['client_uuid']) : null;

            return $this->payments->record([
                'invoice_uuid' => $invoice->uuid,
                'amount' => (float) $data['amount'],
                'method' => $data['payment_method'] ?? PaymentMethod::Cash->value,
                'reference' => $data['payment_reference'] ?? null,
                'cash_session_id' => $session?->getKey(),
                'client_uuid' => $data['client_uuid'],
                'received_at' => $receivedAt,
                'paid_at' => $receivedAt->toDateString(),
                'notes' => isset($data['offline_recorded_at']) ? 'Collected while the till was offline.' : null,
            ], $actor);
        }));

        if ($session) {
            $this->cashRegister->finalizeIfComplete($session);
        }

        return ['payment' => $payment, 'invoice' => $this->invoices->find($invoice->uuid)];
    }

    public function checkCoupon(array $data): array
    {
        $branch = $this->branchContext->branch();

        if (isset($data['appointment_uuid'])) {
            $booking = $this->appointments->find($data['appointment_uuid']);
            $customer = $booking->customer;
            $lines = [[
                'service_id' => $booking->service_id,
                'amount' => $this->linePrice($this->appointmentService($booking), round((float) $booking->price, 2), $data['price'] ?? null, 'price'),
            ]];
        } else {
            $customer = isset($data['phone']) ? $this->customers->findByPhone($data['phone']) : null;
            $lines = $this->couponLines($this->resolveServiceLines($data));
        }

        return $this->coupons->quoteForBill($data['code'], $branch, $customer, $lines);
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

        return DatabaseConflicts::retry(fn (): Collection => DB::transaction(function () use ($data, $actor, $branch): Collection {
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
        }));
    }

    public function checkoutAppointment(string $appointmentUuid, array $data, User $actor): array
    {
        return DatabaseConflicts::retry(fn (): array => $this->attemptAppointmentCheckout($appointmentUuid, $data, $actor));
    }

    private function attemptAppointmentCheckout(string $appointmentUuid, array $data, User $actor): array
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

        // The price snapshotted when it was booked is its menu price.
        $listPrice = round((float) $booking->price, 2);
        $servicePrice = $this->linePrice($this->appointmentService($booking), $listPrice, $data['price'] ?? null, 'price');
        $branch = $this->branchContext->branch();
        $session = $this->cashRegister->forTransaction($data['cash_session_uuid'] ?? null);

        $result = DB::transaction(function () use ($booking, $data, $actor, $branch, $listPrice, $servicePrice, $session): array {
            $session = $session ? $this->cashRegister->admit($session, $data['idempotency_key'] ?? null) : null;
            $staff = $this->resolveAppointmentStaff($booking, $data['staff_uuid'] ?? null);
            ['discount' => $discount, 'coupon' => $coupon] = $this->billDiscount(
                $servicePrice, $data, $branch, $booking->customer,
                [['service_id' => $booking->service_id, 'amount' => $servicePrice]],
            );

            // Keep the booking's revenue snapshot equal to what was charged
            // for the service, same reasoning as checkout().
            Booking::query()->whereKey($booking->getKey())->update([
                'price' => round($servicePrice - $discount, 2),
                'staff_id' => $staff->getKey(),
            ]);

            if ($booking->status !== BookingStatus::Completed) {
                $booking = $this->appointments->complete($booking->uuid, $actor);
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
                    'cash_session_id' => $session?->getKey(),
                    ...$this->servedBy($staff),
                    ...$this->couponColumns($coupon),
                ],
                [[
                    'description' => $booking->service->name,
                    'service_id' => $booking->service_id,
                    'quantity' => 1,
                    'unit_price' => $servicePrice,
                    'list_price' => $listPrice,
                ]],
                $actor,
            );

            Booking::query()->whereKey($booking->getKey())->update(['invoice_id' => $invoice->id]);

            if ($coupon) {
                $this->coupons->recordForInvoice($coupon, $invoice, $booking->customer, $servicePrice, $discount);
            }

            $this->takePayment($invoice, $data, $session, Carbon::now(), $actor);

            return [
                'booking' => $this->appointments->find($booking->uuid),
                'invoice' => $this->invoices->find($invoice->uuid),
            ];
        });

        if ($session) {
            $this->cashRegister->finalizeIfComplete($session);
        }

        return $result;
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
     * The bill's lines at this branch's prices. A price sent by the till is
     * only taken for an open-price item (see linePrice()).
     *
     * @return array<int, array{service: Service, unit_price: float, list_price: float}>
     */
    private function resolveServiceLines(array $data, bool $offline = false, array &$review = []): array
    {
        $prices = $data['service_prices'] ?? [];
        $lines = [];
        $branch = $this->branchContext->branch();

        foreach (array_values($data['service_uuids'] ?? []) as $i => $uuid) {
            $service = $this->services->findByUuid($uuid)
                ?? throw (new ModelNotFoundException)->setModel(Service::class, [$uuid]);

            // Only what is on the menu is sold: a draft or archived service isn't (the till lists
            // published ones only; QA 2026-12-04 found the API sold a draft one at Rs 0).
            if ($service->status !== ServiceStatus::Published) {
                if (! $offline) {
                    throw ValidationException::withMessages(["service_uuids.{$i}" => ["\"{$service->name}\" isn't on the menu, so it can't be sold."]]);
                }
                $review[] = "\"{$service->name}\" was sold offline but isn't on the menu.";
            }

            if ($branch) {
                // Sold offline from the till's copy of the menu, then taken
                // off the menu before it synced: the client was served and
                // has paid, so it's recorded — and flagged.
                if ($offline && ! $this->branchMenu->isOffered($service, $branch)) {
                    $review[] = "\"{$service->name}\" is no longer on this branch's menu.";
                } else {
                    $this->branchMenu->assertOffered($service, $branch);
                }
            }

            // This branch's price for the item, sale price first.
            $listPrice = round($branch ? $this->branchMenu->priceAt($service, $branch) : $service->effectivePrice(), 2);

            $unitPrice = $this->linePrice($service, $listPrice, $prices[$i] ?? null, "service_prices.{$i}", $offline, $review);
            // A price on request has no price until the till sets one: never a line at Rs 0.
            if ($unitPrice <= 0 && ! $offline) {
                throw ValidationException::withMessages(["service_prices.{$i}" => ["\"{$service->name}\" has no price yet. Set its price on the bill."]]);
            }

            $lines[] = [
                'service' => $service,
                'unit_price' => $unitPrice,
                'list_price' => $listPrice,
            ];
        }

        return $lines;
    }

    /** Why an offline bill needs an admin's look, as the column holds it (500 characters). */
    private function reviewReason(array $review): ?string
    {
        return $review === [] ? null : Str::limit(implode(' ', array_unique($review)), 500, '…');
    }

    /**
     * The bill's products at this branch's price (a product is only ever
     * found in the branch the till sells for — another branch's is a 404).
     * A product that is off sale or short of stock refuses the sale — except
     * offline, where the client already has the goods: the sale is recorded
     * and flagged for an admin instead.
     *
     * @return array<int, array{product: Product, quantity: int, unit_price: float, list_price: float, amount: float}>
     */
    private function resolveProductLines(array $data, bool $offline = false, array &$review = []): array
    {
        $lines = [];

        foreach (array_values($data['products'] ?? []) as $i => $row) {
            $product = $this->products->findByUuid($row['uuid'], withTrashed: $offline)
                ?? throw (new ModelNotFoundException)->setModel(Product::class, [$row['uuid']]);

            $quantity = (int) $row['quantity'];
            $listPrice = round((float) $product->price, 2);
            $unitPrice = $this->productPrice($product, $listPrice, $row['unit_price'] ?? null, "products.{$i}.unit_price", $offline, $review);

            if ($offline) {
                if (! $product->is_active || $product->trashed()) {
                    $review[] = "\"{$product->name}\" is no longer sold at this branch.";
                }
            } else {
                if (! $product->is_active) {
                    throw ValidationException::withMessages(["products.{$i}.uuid" => ["\"{$product->name}\" is not for sale."]]);
                }

                if ($product->track_stock && $product->stock_quantity < $quantity) {
                    throw ValidationException::withMessages(["products.{$i}.quantity" => [$product->stock_quantity <= 0
                        ? "\"{$product->name}\" is out of stock."
                        : "Only {$product->stock_quantity} of \"{$product->name}\" left in stock."]]);
                }
            }

            $lines[] = [
                'product' => $product,
                'quantity' => $quantity,
                'unit_price' => $unitPrice,
                'list_price' => $listPrice,
                'amount' => round($unitPrice * $quantity, 2),
            ];
        }

        return $lines;
    }

    /**
     * A product's price is the branch's. The till may send the price it
     * showed so a change since is caught: online that refuses the sale (the
     * menu needs reloading); offline the client has paid the price the till
     * showed, so it is kept and the bill flagged — a paid sale is never
     * rewritten or refused.
     */
    private function productPrice(Product $product, float $listPrice, mixed $requested, string $field, bool $offline, array &$review): float
    {
        if ($requested === null) {
            return $listPrice;
        }

        $price = round((float) $requested, 2);
        if (abs($price - $listPrice) < 0.005) {
            return $listPrice;
        }

        if ($offline) {
            $review[] = "\"{$product->name}\" was charged ".Money::format($price).' offline; the price is '.Money::format($listPrice).'.';

            return $price;
        }

        throw ValidationException::withMessages([
            $field => ["The price of \"{$product->name}\" is now ".Money::format($listPrice).'. Reload the menu to sell it.'],
        ]);
    }

    /**
     * What a line is charged: its menu price, or the till's own price for an
     * item in the open-price category. A different price for any other item
     * (or any deal) is refused — whatever sent it, the menu price holds.
     */
    private function linePrice(Service $service, float $listPrice, mixed $requested, string $field, bool $offline = false, array &$review = []): float
    {
        if ($requested === null) {
            return $listPrice;
        }

        $price = round((float) $requested, 2);
        if (abs($price - $listPrice) < 0.005) {
            return $listPrice;
        }

        if (! $service->isPosPriceEditable()) {
            // Offline, the till charged the price its copy of the menu had.
            // The client has paid it: keep the receipt as it is and flag the
            // bill for an admin, rather than rewrite or refuse a paid sale.
            if ($offline) {
                $review[] = "\"{$service->name}\" was charged ".Money::format($price).' offline; the menu price is '.Money::format($listPrice).'.';

                return $price;
            }

            throw ValidationException::withMessages([
                $field => ["The price of \"{$service->name}\" is fixed at ".Money::format($listPrice).'. Only items in the open-price category can be priced at the till.'],
            ]);
        }

        return $price;
    }

    /**
     * The bill's discount: the coupon's (claimed — row-locked and
     * re-checked — inside the sale's transaction), or none. A discount is
     * only ever given through a coupon an admin created; the till can't
     * type one in (the request refuses it).
     *
     * @param  array<int, array{service_id: ?int, amount: float}>  $couponLines
     * @return array{discount: float, coupon: ?Coupon}
     */
    private function billDiscount(float $subtotal, array $data, Branch $branch, Customer $customer, array $couponLines): array
    {
        if (empty($data['coupon_code'])) {
            return ['discount' => 0.0, 'coupon' => null];
        }

        ['coupon' => $coupon, 'discount' => $discount] = $this->coupons->claimForBill($data['coupon_code'], $branch, $customer, $couponLines);

        if ($subtotal - $discount <= 0) {
            throw ValidationException::withMessages([
                'coupon_code' => ['The bill total must be greater than zero after the discount.'],
            ]);
        }

        return ['discount' => $discount, 'coupon' => $coupon];
    }

    /**
     * @param  array<int, array{service: Service, unit_price: float}>  $lines
     * @return array<int, array{service_id: int, amount: float}>
     */
    private function couponLines(array $lines): array
    {
        return array_map(fn (array $line) => ['service_id' => $line['service']->id, 'amount' => $line['unit_price']], $lines);
    }

    /** The bill's served-by columns: the staff member, and their name as the bill will always print it. */
    private function servedBy(Staff $staff): array
    {
        return ['staff_id' => $staff->getKey(), 'staff_name' => $staff->name];
    }

    private function couponColumns(?Coupon $coupon): array
    {
        return $coupon ? ['coupon_id' => $coupon->getKey(), 'coupon_code' => $coupon->code] : [];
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

    /**
     * The client the bill is for — found by phone number (however it's
     * formatted), or created. Name and phone are required at the till, so
     * there is no anonymous "walk-in" record any more. A returning client's
     * saved details are never overwritten from the till.
     */
    private function resolveCustomer(array $data): Customer
    {
        return $this->customers->findOrCreateByPhone(trim((string) $data['name']), trim((string) $data['phone']), $data['email'] ?? null);
    }

    /** Who served the client: someone active on this branch's team (BranchScope hides every other branch's staff). */
    private function resolveStaff(string $uuid, bool $offline = false, array &$review = []): Staff
    {
        /** @var Staff|null $staff */
        $staff = Staff::query()->where('uuid', $uuid)->first();

        if (! $staff || (int) $staff->branch_id !== (int) $this->branchContext->id()) {
            throw ValidationException::withMessages(['staff_uuid' => ['Choose who served the client from this branch\'s team.']]);
        }

        if ($staff->status !== StaffStatus::Active) {
            if ($offline) {
                $review[] = "{$staff->name} was no longer active on the team when this offline sale synced.";

                return $staff;
            }

            throw ValidationException::withMessages(['staff_uuid' => ["{$staff->name} isn't active on the team. Choose who served the client."]]);
        }

        return $staff;
    }

    /**
     * Records what the client paid now (`amount_paid`, default the whole
     * bill; 0 = pay later) in the counter's session at the moment received.
     */
    private function takePayment(Invoice $invoice, array $data, ?CashSession $session, Carbon $receivedAt, User $actor): void
    {
        $total = round((float) $invoice->total, 2);
        $paid = isset($data['amount_paid']) ? round((float) $data['amount_paid'], 2) : $total;

        if ($paid > $total) {
            throw ValidationException::withMessages(['amount_paid' => ['The amount paid ('.Money::format($paid).') is more than the bill ('.Money::format($total).').']]);
        }

        if ($paid <= 0) {
            return;
        }

        $this->payments->record([
            'invoice_uuid' => $invoice->uuid,
            'amount' => $paid,
            'method' => $data['payment_method'] ?? PaymentMethod::Cash->value,
            'reference' => $data['payment_reference'] ?? null,
            'cash_session_id' => $session?->getKey(),
            'received_at' => $receivedAt,
            'paid_at' => $receivedAt->toDateString(),
        ], $actor);
    }

    /**
     * The appointment's service with its category — the booking's own eager
     * load carries only a few columns, not enough to tell an open-price item.
     */
    private function appointmentService(Booking $booking): Service
    {
        /** @var Service */
        return Service::withTrashed()->with('menuCategory')->findOrFail($booking->service_id);
    }

    /** The staff member chosen at checkout, else the one the appointment was booked with. One of them is required. */
    private function resolveAppointmentStaff(Booking $booking, ?string $staffUuid): Staff
    {
        if ($staffUuid !== null) {
            return $this->resolveStaff($staffUuid);
        }

        /** @var Staff|null $assigned */
        $assigned = $booking->staff_id ? Staff::withTrashed()->find($booking->staff_id) : null;

        return $assigned ?? throw ValidationException::withMessages(['staff_uuid' => ['Choose who served the client.']]);
    }
}
