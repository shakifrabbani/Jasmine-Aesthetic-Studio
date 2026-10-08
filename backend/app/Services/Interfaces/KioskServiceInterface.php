<?php

declare(strict_types=1);

namespace App\Services\Interfaces;

interface KioskServiceInterface
{
    /**
     * Sales summary scoped to source='kiosk' invoices only — the desktop
     * app's checkout() flow — separate from the main Finance Dashboard's
     * booking-based revenue figures.
     *
     * @return array{today_sales: float, week_sales: float, month_sales: float, total_sales: float, collected: float, outstanding: float, unpaid_count: int}
     */
    public function stats(): array;

    /**
     * The POS dashboard — a Branch Admin's home screen: today's till takings
     * (bills, average bill, collected by payment method), the trend over the
     * last `$days` days, this month's best sellers, today's takings per POS
     * login and per nail artist, today's appointments, and the latest bills.
     * Voided bills never count as sales.
     */
    public function dashboard(int $days = 14): array;
}
