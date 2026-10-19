<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Finance\StoreInvoiceRequest;
use App\Http\Requests\Finance\UpdateInvoiceRequest;
use App\Http\Requests\Finance\VoidInvoiceRequest;
use App\Http\Resources\InvoiceResource;
use App\Models\Invoice;
use App\Services\Interfaces\CashRegisterServiceInterface;
use App\Services\Interfaces\ExportServiceInterface;
use App\Services\Interfaces\InvoicePdfServiceInterface;
use App\Services\Interfaces\InvoiceServiceInterface;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class InvoiceController extends Controller
{
    public function __construct(
        private readonly InvoiceServiceInterface $invoices,
        private readonly InvoicePdfServiceInterface $pdf,
        private readonly ExportServiceInterface $export,
    ) {}

    public function index(): JsonResponse
    {
        $this->authorize('viewAny', Invoice::class);
        $perPage = (int) request()->integer('per_page', 15);

        return $this->success(InvoiceResource::collection($this->invoices->list($perPage)), 'Invoices retrieved successfully.');
    }

    public function trashed(): JsonResponse
    {
        $this->authorize('viewAny', Invoice::class);
        $perPage = (int) request()->integer('per_page', 15);

        return $this->success(InvoiceResource::collection($this->invoices->trashed($perPage)), 'Trashed invoices retrieved successfully.');
    }

    public function show(string $invoice): JsonResponse
    {
        $found = $this->invoices->find($invoice);
        $this->authorize('view', $found);

        return $this->success(new InvoiceResource($found), 'Invoice retrieved successfully.');
    }

    public function store(StoreInvoiceRequest $request): JsonResponse
    {
        $this->authorize('create', Invoice::class);
        $invoice = $this->invoices->create($request->safe()->except('items'), $request->validated('items'), $request->user());

        return $this->created(new InvoiceResource($invoice), 'Invoice created successfully.');
    }

    public function update(UpdateInvoiceRequest $request, string $invoice): JsonResponse
    {
        $this->authorize('update', $this->invoices->find($invoice));
        $updated = $this->invoices->update($invoice, $request->safe()->except('items'), $request->validated('items'), $request->user());

        return $this->success(new InvoiceResource($updated), 'Invoice updated successfully.');
    }

    public function destroy(Request $request, string $invoice): JsonResponse
    {
        $this->authorize('delete', $this->invoices->find($invoice));
        $this->invoices->delete($invoice, $request->user());

        return $this->deleted('Invoice deleted successfully.');
    }

    public function restore(Request $request, string $invoice): JsonResponse
    {
        $this->authorize('restore', Invoice::class);
        $restored = $this->invoices->restore($invoice, $request->user());

        return $this->success(new InvoiceResource($restored), 'Invoice restored successfully.');
    }

    public function void(VoidInvoiceRequest $request, string $invoice): JsonResponse
    {
        $this->authorize('update', $this->invoices->find($invoice));
        $drawer = $request->filled('cash_session_uuid') ? app(CashRegisterServiceInterface::class)->find($request->validated('cash_session_uuid')) : null;
        $voided = $this->invoices->void($invoice, $request->validated('reason'), $request->user(), $drawer);

        return $this->success(new InvoiceResource($voided), "Invoice {$voided->invoice_number} voided — its payments were refunded.");
    }

    public function send(Request $request, string $invoice): JsonResponse
    {
        $this->authorize('update', $this->invoices->find($invoice));
        $sent = $this->invoices->send($invoice, $request->user());

        return $this->success(new InvoiceResource($sent), 'Invoice sent successfully.');
    }

    public function downloadPdf(string $invoice): Response
    {
        $found = $this->invoices->find($invoice);
        $this->authorize('view', $found);

        $pdf = $this->pdf->render($found);

        return response($pdf, 200, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => "attachment; filename=\"invoice-{$found->invoice_number}.pdf\"",
        ]);
    }

    /** Respects the same ?search=/?filter[]=/?date_from=/?date_to= the list view is currently showing. */
    public function export(): StreamedResponse
    {
        $this->authorize('viewAny', Invoice::class);
        // The list sends its current ?page= along with its filters; an export
        // is every matching bill, not "page 3 of one enormous page" (empty).
        request()->merge(['page' => 1]);
        $invoices = $this->invoices->list(PHP_INT_MAX)->getCollection();

        $headers = ['Invoice #', 'Customer', 'Issue Date', 'Total', 'Paid', 'Remaining', 'Status'];
        $rows = $invoices->map(fn (Invoice $i) => [
            $i->invoice_number, $i->customer?->name, $i->issue_date?->toDateString(),
            number_format((float) $i->total, 2), number_format((float) $i->paid_amount, 2),
            number_format($i->remainingAmount(), 2), $i->payment_status->label(),
        ])->all();

        return $this->export->csv('invoices-'.now()->format('Y-m-d').'.csv', $headers, $rows);
    }
}
