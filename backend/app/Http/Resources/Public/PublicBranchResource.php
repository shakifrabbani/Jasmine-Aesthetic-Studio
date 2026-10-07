<?php

declare(strict_types=1);

namespace App\Http\Resources\Public;

use App\Models\Branch;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin Branch
 *
 * What a website visitor sees of a branch: where it is, how to reach it and
 * when it's open. business_hours is always the *effective* schedule (the
 * branch's own, or the salon-wide default), so the site never has to know
 * about the fallback.
 */
class PublicBranchResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'uuid' => $this->uuid,
            'name' => $this->name,
            'slug' => $this->slug,
            'phone' => $this->phone,
            'email' => $this->email,
            'address' => $this->address,
            'city' => $this->city,
            'map_url' => $this->map_url,
            'business_hours' => $this->effectiveBusinessHours(),
        ];
    }
}
