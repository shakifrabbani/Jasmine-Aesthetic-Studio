<?php

declare(strict_types=1);

namespace App\Support;

/**
 * A search term as a LIKE pattern. % and _ are wildcards in LIKE: typed into
 * a search box they would match everything, so they are escaped and searched
 * as the characters they are.
 */
final class Like
{
    /** A search box's value as text: trimmed, and '' for anything that is not text (e.g. ?search[]=x). */
    public static function term(mixed $value): string
    {
        return is_string($value) ? trim($value) : '';
    }

    public static function contains(string $term): string
    {
        return '%'.addcslashes($term, '%_\\').'%';
    }
}
