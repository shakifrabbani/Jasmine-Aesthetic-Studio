<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\WebsiteContent\UpdateSeoSettingRequest;
use App\Http\Resources\SeoSettingResource;
use App\Services\Interfaces\SeoSettingServiceInterface;
use Illuminate\Http\JsonResponse;

/** Singleton resource — no index/store/destroy, just show/update of the one row. */
class SeoSettingController extends Controller
{
    public function __construct(private readonly SeoSettingServiceInterface $seoSettings) {}

    public function show(): JsonResponse
    {
        return $this->success(new SeoSettingResource($this->seoSettings->get()), 'SEO settings retrieved successfully.');
    }

    public function update(UpdateSeoSettingRequest $request): JsonResponse
    {
        $updated = $this->seoSettings->update(
            $request->safe()->except(['og_image', 'favicon']),
            $request->file('og_image'),
            $request->file('favicon'),
            $request->user(),
        );

        return $this->success(new SeoSettingResource($updated), 'SEO settings updated successfully.');
    }
}
