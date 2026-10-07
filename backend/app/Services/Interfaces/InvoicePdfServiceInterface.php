<?php

declare(strict_types=1);

namespace App\Services\Interfaces;

use App\Models\Invoice;

interface InvoicePdfServiceInterface
{
    /** Raw PDF bytes — used both for the download endpoint and email attachment. */
    public function render(Invoice $invoice): string;
}
