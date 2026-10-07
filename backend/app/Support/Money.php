<?php

declare(strict_types=1);

namespace App\Support;

use App\Models\WebsiteSetting;

/**
 * Server-side money formatting in the salon's configured currency (Website
 * Settings → currency, an ISO 4217 code such as "PKR"), for the few places
 * the backend itself renders an amount: validation messages, activity-log
 * lines, PDFs and CSV headers. The frontends format with Intl.NumberFormat
 * from the same setting, so both agree.
 */
final class Money
{
    public const string DEFAULT_CURRENCY = 'PKR';

    public static function currency(): string
    {
        $code = WebsiteSetting::query()->value('currency');

        return is_string($code) && $code !== '' ? strtoupper($code) : self::DEFAULT_CURRENCY;
    }

    public static function format(float|int|string|null $amount, ?string $currency = null): string
    {
        return ($currency ?? self::currency()).' '.number_format((float) $amount, 2);
    }
}
