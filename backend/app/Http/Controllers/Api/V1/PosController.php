<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Enums\PaymentMethod;
use App\Http\Controllers\Controller;
use App\Http\Requests\Pos\PosAppointmentCheckoutRequest;
use App\Http\Requests\Pos\PosBookRequest;
use App\Http\Requests\Pos\PosCheckoutRequest;
use App\Http\Requests\Pos\PosCollectPaymentRequest;
use App\Http\Requests\Pos\PosCouponCheckRequest;
use App\Http\Resources\AppointmentResource;
use App\Http\Resources\BranchSummaryResource;
use App\Http\Resources\InvoiceResource;
use App\Http\Resources\PaymentResource;
use App\Http\Resources\UserResource;
use App\Models\Clinic\Setting as ClinicSetting;
use App\Models\Invoice;
use App\Models\WebsiteSetting;
use App\Services\ClinicBilling;
use App\Services\Interfaces\PosServiceInterface;
use App\Support\BranchContext;
use App\Support\ClinicAccess;
use App\Support\Like;
use App\Support\Money;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * The desktop POS app's API — one branch's till. Behind auth + a required
 * branch (routes/api/v1.php): a Branch Admin is always on their own
 * branch; a Super Admin must have picked one.
 */
class PosController extends Controller
{
    public function __construct(
        private readonly PosServiceInterface $pos,
        private readonly BranchContext $branchContext,
    ) {}

    /**
     * Everything the till needs to boot after sign-in: who is signed in,
     * which branch the till belongs to, and the receipt/currency settings.
     */
    public function session(Request $request): JsonResponse
    {
        $settings = WebsiteSetting::query()->first();

        return $this->success([
            'user' => new UserResource($request->user()->load('branch')),
            'branch' => new BranchSummaryResource($this->branchContext->branch()),
            'is_locked_to_branch' => $this->branchContext->isLocked(),
            'settings' => [
                'salon_name' => $settings?->salon_name,
                'logo_url' => $settings?->logoUrl(),
                'kiosk_media_url' => $settings?->kioskMediaUrl(),
                'kiosk_media_type' => $settings?->kiosk_media_type,
                'currency' => Money::currency(),
                'timezone' => $settings?->timezone,
            ],
            // Billing tabs this login may hold at once — set by an admin, never by the till.
            'tabs' => ['limit' => $request->user()->pos_tab_limit ?? (int) config('pos.tabs.default', 3)],
            'offline' => ['auth_hours' => (int) config('pos.offline.auth_hours', 72)],
            'cash_sessions_required' => (bool) config('pos.cash_sessions.required'),
            'server_time' => now()->toIso8601String(),
            'payment_methods' => collect(PaymentMethod::cases())
                ->map(fn (PaymentMethod $method) => ['value' => $method->value, 'label' => $method->label()])
                ->all(),
            // The skin clinic's side of the app, when this login may bill it
            // too (null = the studio only). Its receipt header and footer.
            'clinic' => ClinicAccess::isCounter($request->user()) ? [
                ...ClinicSetting::current()->only(['name', 'phone', 'whatsapp', 'email', 'address', 'city', 'invoice_footer']),
                'payment_methods' => ClinicBilling::METHODS,
            ] : null,
        ], 'POS session retrieved successfully.');
    }

    public function checkout(PosCheckoutRequest $request): JsonResponse
    {
        $result = $this->pos->checkout($request->validated(), $request->user());

        return $this->created([
            'bookings' => AppointmentResource::collection($result['bookings']),
            'invoice' => new InvoiceResource($result['invoice']),
        ], 'Sale completed — invoice '.$result['invoice']->invoice_number.' issued.');
    }

    /**
     * The till's coupon preview. A usable and an unusable code are both a
     * successful answer, so this is 200 either way — `valid` is the verdict
     * and `reason` says why not (same contract as /coupons/validate).
     */
    public function checkCoupon(PosCouponCheckRequest $request): JsonResponse
    {
        $result = $this->pos->checkCoupon($request->validated());
        $coupon = $result['coupon'];

        return $this->success([
            'valid' => $result['valid'],
            'reason' => $result['reason'],
            'discount_amount' => $result['discount_amount'],
            'coupon' => $result['valid'] && $coupon ? [
                'code' => $coupon->code,
                'name' => $coupon->name,
                'discount_type' => $coupon->discount_type->value,
                'discount_value' => (float) $coupon->discount_value,
            ] : null,
        ], 'Coupon checked.');
    }

    /** Earlier bills still owing at this branch (search: bill number, client name or phone). */
    public function outstanding(Request $request): JsonResponse
    {
        $request->validate(['search' => ['nullable', 'string', 'max:100']]);

        return $this->success(
            $this->pos->outstandingInvoices(Like::term($request->query('search')))->map(fn (Invoice $invoice) => [
                'uuid' => $invoice->uuid,
                'invoice_number' => $invoice->invoice_number,
                'issue_date' => $invoice->issue_date?->toDateString(),
                'customer' => $invoice->customer ? ['name' => $invoice->customer->name, 'phone' => $invoice->customer->phone] : null,
                'total' => (float) $invoice->total,
                'paid_amount' => (float) $invoice->paid_amount,
                'remaining_amount' => $invoice->remainingAmount(),
            ])->values(),
            'Outstanding bills retrieved successfully.',
        );
    }

    /** Money collected at the till against an earlier bill — in this counter's session. */
    public function collect(PosCollectPaymentRequest $request, string $invoice): JsonResponse
    {
        $result = $this->pos->collect($invoice, $request->validated(), $request->user());

        return $this->created([
            'payment' => new PaymentResource($result['payment']),
            'invoice' => new InvoiceResource($result['invoice']),
        ], 'Payment of '.Money::format((float) $result['payment']->amount).' collected on '.$result['invoice']->invoice_number.'.');
    }

    public function summary(Request $request): JsonResponse
    {
        $request->validate(['date' => ['nullable', 'date']]);

        return $this->success($this->pos->summary($request->query('date')), 'POS summary retrieved successfully.');
    }

    public function book(PosBookRequest $request): JsonResponse
    {
        $bookings = $this->pos->book($request->validated(), $request->user());

        return $this->created(AppointmentResource::collection($bookings), 'Appointment booked and confirmed.');
    }

    public function checkoutAppointment(PosAppointmentCheckoutRequest $request, string $appointment): JsonResponse
    {
        $result = $this->pos->checkoutAppointment($appointment, $request->validated(), $request->user());

        return $this->created([
            'appointment' => new AppointmentResource($result['booking']),
            'invoice' => new InvoiceResource($result['invoice']),
        ], 'Checked out — invoice '.$result['invoice']->invoice_number.' issued.');
    }

    public function team(Request $request): JsonResponse
    {
        $request->validate(['date' => ['nullable', 'date']]);

        return $this->success($this->pos->team($request->query('date')), 'Team retrieved successfully.');
    }
}
