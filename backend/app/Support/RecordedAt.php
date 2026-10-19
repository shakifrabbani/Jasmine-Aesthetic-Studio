<?php

declare(strict_types=1);

namespace App\Support;

use Illuminate\Support\Carbon;
use Illuminate\Validation\ValidationException;

/**
 * When something happened at a till that was offline: the till's own clock,
 * in salon time. Trusted only within limits — never in the future (beyond a
 * small clock skew) and never older than config pos.offline.max_age_hours;
 * anything outside that is refused for an admin to look at.
 */
final class RecordedAt
{
    private const int CLOCK_SKEW_MINUTES = 10;

    public static function parse(?string $value, string $field): Carbon
    {
        if ($value === null || $value === '') {
            return Carbon::now();
        }

        $at = SalonTime::parse($value);
        $now = Carbon::now();

        if ($at->gt($now->copy()->addMinutes(self::CLOCK_SKEW_MINUTES))) {
            throw ValidationException::withMessages([$field => ["The till's clock is ahead of the server's ({$at->format('d M H:i')}). Set the computer's date and time, then sync again."]]);
        }

        $maxAge = (int) config('pos.offline.max_age_hours', 168);
        if ($at->lt($now->copy()->subHours($maxAge))) {
            throw ValidationException::withMessages([$field => ["Recorded {$at->format('d M H:i')} — more than {$maxAge} hours ago. An admin has to enter it."]]);
        }

        return $at;
    }
}
