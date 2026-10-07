<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Enums\PaymentMethod;
use App\Http\Controllers\Controller;
use App\Http\Requests\Pos\PosAppointmentCheckoutRequest;
use App\Http\Requests\Pos\PosBookRequest;
use App\Http\Requests\Pos\PosCheckoutRequest;
use App\Http\Resources\AppointmentResource;
use App\Http\Resources\BranchSummaryResource;
use App\Http\Resources\InvoiceResource;
use App\Http\Resources\UserResource;
use App\Models\WebsiteSetting;
use App\Services\Interfaces\PosServiceInterface;
use App\Support\BranchContext;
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
            'payment_methods' => collect(PaymentMethod::cases())
                ->map(fn (PaymentMethod $method) => ['value' => $method->value, 'label' => $method->label()])
                ->all(),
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
