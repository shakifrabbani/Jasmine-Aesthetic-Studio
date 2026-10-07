<?php

declare(strict_types=1);

namespace App\Services;

use App\Models\Invoice;
use App\Services\Interfaces\InvoicePdfServiceInterface;
use Barryvdh\DomPDF\Facade\Pdf;

final class InvoicePdfService implements InvoicePdfServiceInterface
{
    public function render(Invoice $invoice): string
    {
        return Pdf::loadView('pdf.invoice', ['invoice' => $invoice])
            ->setPaper('a4')
            ->output();
    }
}
