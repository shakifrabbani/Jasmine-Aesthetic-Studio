<?php

declare(strict_types=1);

namespace App\Support;

use App\Models\Branch;
use App\Models\WebsiteSetting;

/**
 * The salon's display name for server-rendered output (emails, PDFs), read
 * from Website Settings so a rename in the admin panel shows up everywhere
 * without a deploy. Falls back to APP_NAME.
 */
final class Brand
{
    public static function name(): string
    {
        $name = WebsiteSetting::query()->value('salon_name');

        return is_string($name) && $name !== '' ? $name : (string) config('app.name');
    }

    /**
     * The salon's logo as a data URI, for PDFs: dompdf renders it without
     * remote fetching or filesystem chroot rules. Null if the file is missing.
     */
    public static function logoDataUri(bool $mono = false): ?string
    {
        // JPEG on white: dompdf embeds it as-is (~45 KB), where a transparent
        // PNG gets re-encoded uncompressed and bloats every PDF to ~900 KB.
        // $mono: the all-black logo for bills, which must print clearly in
        // black and white (burgundy on a mono printer is a muddy grey).
        $path = resource_path($mono ? 'brand/logo-mono.jpg' : 'brand/logo.jpg');

        return is_file($path) ? 'data:image/jpeg;base64,'.base64_encode((string) file_get_contents($path)) : null;
    }

    /** "Jasmine Aesthetic Studio — Gulberg Branch", or just the salon name. */
    public static function withBranch(?Branch $branch): string
    {
        return $branch ? self::name().' — '.$branch->name : self::name();
    }

    /** One-line "where to find us" for a branch, or null if it has no address/phone yet. */
    public static function branchLocation(?Branch $branch): ?string
    {
        if (! $branch) {
            return null;
        }

        $parts = array_filter([$branch->address, $branch->city, $branch->phone]);

        return $parts === [] ? null : implode(' · ', $parts);
    }
}
