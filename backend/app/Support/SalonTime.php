<?php

declare(strict_types=1);

namespace App\Support;

use Illuminate\Support\Carbon;

/**
 * The salon runs on its own wall clock (APP_TIMEZONE, e.g. Asia/Karachi):
 * opening hours, staff shifts, "today" and every stored DATETIME are local
 * salon time.
 *
 * Clients send times two ways — the website/admin as naive local strings
 * ("2026-10-06 14:00"), the POS as UTC instants ("2026-10-06T09:00:00Z").
 * Both must land on the same local wall time before being compared with
 * opening hours or saved, which is all this does: parse, then convert into
 * the app timezone (a naive string is already read as app-local).
 */
final class SalonTime
{
    public static function parse(string $value): Carbon
    {
        return Carbon::parse($value)->setTimezone((string) config('app.timezone'));
    }
}
