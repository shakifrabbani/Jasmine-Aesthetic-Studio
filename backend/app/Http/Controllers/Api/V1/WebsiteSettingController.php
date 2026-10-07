<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\WebsiteContent\UpdateWebsiteSettingRequest;
use App\Http\Resources\WebsiteSettingResource;
use App\Services\Interfaces\WebsiteSettingServiceInterface;
use Illuminate\Http\JsonResponse;

/** Singleton resource — no index/store/destroy, just show/update of the one row. */
class WebsiteSettingController extends Controller
{
    public function __construct(private readonly WebsiteSettingServiceInterface $settings) {}

    public function show(): JsonResponse
    {
        return $this->success(new WebsiteSettingResource($this->settings->get()), 'Website settings retrieved successfully.');
    }

    public function update(UpdateWebsiteSettingRequest $request): JsonResponse
    {
        $updated = $this->settings->update(
            $request->safe()->except(['logo', 'favicon', 'kiosk_media', 'clear_kiosk_media']),
            $request->file('logo'),
            $request->file('favicon'),
            $request->file('kiosk_media'),
            $request->boolean('clear_kiosk_media'),
            $request->user(),
        );

        return $this->success(new WebsiteSettingResource($updated), 'Website settings updated successfully.');
    }
}
