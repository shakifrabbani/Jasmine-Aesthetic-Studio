<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1\Clinic;

use App\Http\Controllers\Controller;
use App\Models\Clinic\Invoice;
use App\Models\Clinic\Purchase;
use App\Models\Clinic\SalesReturn;
use App\Models\Clinic\Supplier;
use App\Services\ClinicPharmacy;
use App\Services\PharmacyReports;
use App\Support\ClinicAccess;
use App\Support\Like;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Validation\Rule;
use Symfony\Component\HttpFoundation\Response;

/**
 * The pharmacy's purchases (received into batches), supplier payments and returns, returns from patients,
 * and its reports. Buying and stock are the "products" module's (clinic admin, pharmacist); a return from a
 * patient also moves money, so it needs billing as well.
 */
class PharmacyController extends Controller
{
    public function __construct(private readonly ClinicPharmacy $pharmacy, private readonly PharmacyReports $reports) {}

    public function purchases(Request $request): JsonResponse
    {
        $this->allow($request, 'products');
        $query = Purchase::query()->with(['supplier', 'items'])->orderByDesc('purchased_on')->orderByDesc('id');
        if ($term = Like::term($request->query('search'))) {
            $like = '%'.addcslashes($term, '%_\\').'%';
            $query->where(fn ($q) => $q->where('number', 'like', $like)->orWhere('supplier_invoice_no', 'like', $like)->orWhereHas('supplier', fn ($s) => $s->where('name', 'like', $like)));
        }
        if (is_string($uuid = $request->query('supplier')) && $uuid !== '') {
            $query->whereHas('supplier', fn ($q) => $q->where('uuid', $uuid));
        }
        foreach (['from' => '>=', 'to' => '<='] as $param => $operator) {
            $date = $request->query($param);
            if (is_string($date) && preg_match('/^\d{4}-\d{2}-\d{2}$/', $date)) {
                $query->whereDate('purchased_on', $operator, $date);
            }
        }
        $page = $query->paginate(min(100, max(1, $request->integer('per_page', 15))));

        return $this->success($page->through(fn (Purchase $p) => $p->toApi()));
    }

    public function showPurchase(Request $request, string $uuid): JsonResponse
    {
        $this->allow($request, 'products');

        return $this->success($this->pharmacy->purchase($this->findPurchase($uuid))->toApi(true));
    }

    public function storePurchase(Request $request): JsonResponse
    {
        $this->allow($request, 'products', 'manage');
        $data = $request->validate([
            'idempotency_key' => ['nullable', 'string', 'min:8', 'max:64'],
            'supplier_uuid' => ['required', 'uuid'],
            'supplier_invoice_no' => ['nullable', 'string', 'max:60'],
            'purchased_on' => ['required', 'date', 'before_or_equal:today'],
            'notes' => ['nullable', 'string', 'max:1000'],
            'items' => ['required', 'array', 'min:1', 'max:100'],
            'items.*.product_uuid' => ['required', 'uuid'],
            'items.*.unit_uuid' => ['nullable', 'uuid'],
            'items.*.packages' => ['required', 'integer', 'min:1', 'max:100000'],
            'items.*.price_per_package' => ['required', 'numeric', 'min:0', 'max:9999999'],
            'items.*.discount' => ['nullable', 'numeric', 'min:0', 'max:9999999'],
            'items.*.tax' => ['nullable', 'numeric', 'min:0', 'max:9999999'],
            'items.*.batch_number' => ['required', 'string', 'max:60'],
            'items.*.manufactured_on' => ['nullable', 'date', 'before_or_equal:today'],
            'items.*.expires_on' => ['nullable', 'date'],
            'paid_amount' => ['nullable', 'numeric', 'min:0', 'max:99999999'],
            'method' => [Rule::requiredIf((float) $request->input('paid_amount') > 0), 'nullable', Rule::in(ClinicPharmacy::METHODS)],
            'reference' => ['nullable', 'string', 'max:255'],
        ]);

        return $this->created($this->pharmacy->receive($data, $request->user())->toApi(true), 'Purchase received.');
    }

    public function payPurchase(Request $request, string $uuid): JsonResponse
    {
        $this->allow($request, 'products', 'manage');
        $data = $request->validate([
            'amount' => ['required', 'numeric', 'min:0.01', 'max:99999999'], 'method' => ['required', Rule::in(ClinicPharmacy::METHODS)],
            'reference' => ['nullable', 'string', 'max:255'], 'paid_on' => ['nullable', 'date', 'before_or_equal:today'],
        ]);

        return $this->success($this->pharmacy->pay($this->findPurchase($uuid), $data, $request->user())->toApi(true), 'Payment recorded.');
    }

    public function returnPurchase(Request $request, string $uuid): JsonResponse
    {
        $this->allow($request, 'products', 'manage');
        $data = $request->validate([
            'reason' => ['required', 'string', 'min:3', 'max:255'],
            'items' => ['required', 'array', 'min:1', 'max:100'],
            'items.*.purchase_item_id' => ['required', 'integer'],
            'items.*.base_quantity' => ['required', 'integer', 'min:1', 'max:1000000'],
        ]);

        return $this->success($this->pharmacy->returnToSupplier($this->findPurchase($uuid), $data['items'], $data['reason'], $request->user())->toApi(true), 'Returned to the supplier.');
    }

    public function paySupplier(Request $request, string $uuid): JsonResponse
    {
        $this->allow($request, 'products', 'manage');
        $data = $request->validate([
            'amount' => ['required', 'numeric', 'min:0.01', 'max:99999999'], 'method' => ['required', Rule::in(ClinicPharmacy::METHODS)],
            'reference' => ['nullable', 'string', 'max:255'], 'paid_on' => ['nullable', 'date', 'before_or_equal:today'],
        ]);
        $supplier = Supplier::query()->where('uuid', $uuid)->firstOrFail();

        return $this->success($this->pharmacy->payOnAccount($supplier, $data, $request->user())->toApi($request->user()), 'Payment recorded.');
    }

    /** Items a patient brings back from a bill. Moves stock and money: the clinic admin or pharmacist. */
    public function returnSale(Request $request, string $uuid): JsonResponse
    {
        $this->allow($request, 'billing', 'manage');
        $this->allow($request, 'products', 'manage');
        $data = $request->validate([
            'idempotency_key' => ['nullable', 'string', 'min:8', 'max:64'],
            'reason' => ['required', 'string', 'min:3', 'max:255'],
            'method' => ['nullable', Rule::in(ClinicPharmacy::METHODS)],
            'items' => ['required', 'array', 'min:1', 'max:60'],
            'items.*.invoice_item_id' => ['required', 'integer'],
            'items.*.quantity' => ['required', 'integer', 'min:1', 'max:100000'],
            'items.*.condition' => ['required', Rule::in(ClinicPharmacy::CONDITIONS)],
        ]);
        $invoice = Invoice::query()->where('uuid', $uuid)->firstOrFail();
        $return = $this->pharmacy->returnSale($invoice, $data['items'], $data['reason'], $data['method'] ?? null, $data['idempotency_key'] ?? null, $request->user());

        return $this->created(['return' => $return->toApi(), 'invoice' => $invoice->refresh()->load(['items', 'payments', 'patient'])->toApi($request->user())], 'Return recorded.');
    }

    public function saleReturns(Request $request, string $uuid): JsonResponse
    {
        $this->allow($request, 'billing');
        $invoice = Invoice::query()->where('uuid', $uuid)->firstOrFail();

        return $this->success(SalesReturn::query()->where('invoice_id', $invoice->id)->with(['items', 'invoice'])->orderBy('id')->get()->map(fn (SalesReturn $r) => $r->toApi())->all());
    }

    public function report(Request $request, string $type): JsonResponse
    {
        abort_unless(in_array($type, PharmacyReports::TYPES, true), Response::HTTP_NOT_FOUND);
        abort_unless(ClinicAccess::can($request->user(), 'reports') || ClinicAccess::can($request->user(), 'products', 'manage'), Response::HTTP_FORBIDDEN, 'Your clinic role does not allow this.');
        $data = $request->validate(['from' => ['nullable', 'date_format:Y-m-d'], 'to' => ['nullable', 'date_format:Y-m-d', 'after_or_equal:from'], 'days' => ['nullable', 'integer', 'min:1', 'max:365']]);
        $from = Carbon::parse($data['from'] ?? today()->startOfMonth()->toDateString())->startOfDay();
        $to = Carbon::parse($data['to'] ?? today()->toDateString())->endOfDay();

        return $this->success($this->reports->report($type, $from, $to, (int) ($data['days'] ?? 30)));
    }

    private function findPurchase(string $uuid): Purchase
    {
        return Purchase::query()->where('uuid', $uuid)->firstOrFail();
    }

    private function allow(Request $request, string $module, string $ability = 'view'): void
    {
        abort_unless(ClinicAccess::can($request->user(), $module, $ability), Response::HTTP_FORBIDDEN, 'Your clinic role does not allow this.');
    }
}
