<?php

declare(strict_types=1);

namespace App\Services\Interfaces;

interface KioskServiceInterface
{
    /**
     * Sales summary scoped to source='kiosk' invoices only — the desktop
     * app's checkout() flow — separate from the main Finance Dashboard's
     * booking-based revenue figures.
     * @return array{today_sales: float, week_sales: float, month_sales: float, total_sales: float, collected: float, outstanding: float, unpaid_count: int}
     */
    public function stats(): array;
}
