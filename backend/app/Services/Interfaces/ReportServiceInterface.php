<?php

declare(strict_types=1);

namespace App\Services\Interfaces;

/**
 * Every method takes the same filter shape —
 * {date_from?, date_to?, staff_uuid?, service_uuid?, customer_uuid?, payment_method?, status?} —
 * and applies whichever of those are actually relevant to that report.
 * Unset/empty keys are simply not applied.
 */
interface ReportServiceInterface
{
    public function revenue(array $filters): array;

    public function appointments(array $filters): array;

    public function customers(array $filters): array;

    public function staffPerformance(array $filters): array;

    public function servicePerformance(array $filters): array;

    public function expenses(array $filters): array;

    public function payments(array $filters): array;

    public function profitAndLoss(array $filters): array;

    public function coupons(array $filters): array;
}
