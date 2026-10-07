<?php

declare(strict_types=1);

namespace App\Services\Interfaces;

use Symfony\Component\HttpFoundation\StreamedResponse;

interface ExportServiceInterface
{
    /**
     * @param  string[]  $headers
     * @param  array<int, array<int, mixed>>  $rows
     */
    public function csv(string $filename, array $headers, array $rows): StreamedResponse;

    /**
     * @param  string[]  $headers
     * @param  array<int, array<int, mixed>>  $rows
     */
    public function excel(string $filename, array $headers, array $rows): StreamedResponse;

    /**
     * @param  string[]  $headers
     * @param  array<int, array<int, mixed>>  $rows
     */
    public function pdf(string $filename, string $title, array $headers, array $rows): \Illuminate\Http\Response;
}
