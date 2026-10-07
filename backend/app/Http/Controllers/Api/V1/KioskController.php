<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Services\Interfaces\KioskServiceInterface;
use Illuminate\Http\JsonResponse;

/**
 * Read-only sales summary for the Kiosk App admin section — the invoice
 * list itself is just GET /invoices?filter[source]=kiosk, reusing
 * InvoiceController wholesale (list/show/mark-paid all already exist there).
 */
class KioskController extends Controller
{
    public function __construct(private readonly KioskServiceInterface $kiosk) {}

    public function stats(): JsonResponse
    {
        return $this->success($this->kiosk->stats(), 'Kiosk stats retrieved successfully.');
    }
}
