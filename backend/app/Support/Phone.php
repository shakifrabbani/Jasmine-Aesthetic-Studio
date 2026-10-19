<?php

declare(strict_types=1);

namespace App\Support;

/**
 * A client's phone number as the one key that identifies them (config
 * pos.phone). Normalising only removes formatting — spaces, dashes,
 * brackets — and folds the international form of a local number back to
 * its local form ("+92 300 1234567" / "0092..." / "92300..." →
 * "03001234567"). Two numbers that differ in any digit stay two clients.
 */
final class Phone
{
    /** The digits that identify the number, or null when there are none. */
    public static function normalize(?string $phone): ?string
    {
        $raw = trim((string) $phone);
        $digits = preg_replace('/\D+/', '', $raw) ?? '';

        if ($digits === '') {
            return null;
        }

        $countryCode = (string) config('pos.phone.country_code', '');
        $trunk = (string) config('pos.phone.trunk_prefix', '0');

        // 00 is the international dialling prefix: "0092..." is "+92...".
        if ($countryCode !== '' && str_starts_with($digits, '00'.$countryCode)) {
            $digits = substr($digits, 2);
        }

        // A local number always starts with the trunk prefix, so digits
        // starting with the country code are the international form.
        if ($countryCode !== '' && str_starts_with($digits, $countryCode) && ! str_starts_with($digits, $trunk)) {
            $digits = $trunk.substr($digits, strlen($countryCode));
        }

        return $digits;
    }

    /** Why $phone can't be a client's number, or null when it can. */
    public static function problem(?string $phone): ?string
    {
        $raw = trim((string) $phone);

        if (! preg_match('/^\+?[\d\s\-().]+$/', $raw)) {
            return 'Enter a phone number using digits only (spaces, dashes and a leading + are fine).';
        }

        $digits = (string) self::normalize($raw);
        $min = (int) config('pos.phone.min_digits', 10);
        $max = (int) config('pos.phone.max_digits', 15);

        if (strlen($digits) < $min || strlen($digits) > $max) {
            return "A phone number has {$min} to {$max} digits.";
        }

        // 0000000000 (the old walk-in placeholder), 1111111111, ...
        if (count(array_unique(str_split($digits))) === 1) {
            return 'Enter the client\'s real phone number.';
        }

        return null;
    }
}
