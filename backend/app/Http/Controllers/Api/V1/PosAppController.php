<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;

/** The current branch POS installer, for the admin panel's download button. */
class PosAppController extends Controller
{
    public function show(): JsonResponse
    {
        $url = config('pos.app.download_url');

        return $this->success([
            'available' => is_string($url) && $url !== '',
            'version' => config('pos.app.version'),
            'download_url' => $url ?: null,
            'platform' => 'Windows 10/11 (64-bit)',
        ], 'POS app details retrieved successfully.');
    }
}
