<?php

declare(strict_types=1);

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Facades\Storage;

/** @mixin \App\Models\AboutContent */
class AboutContentResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'title' => $this->title,
            'subtitle' => $this->subtitle,
            'description' => $this->description,
            'images' => collect($this->images ?? [])->map(fn (string $path) => [
                'path' => $path,
                'url' => Storage::disk('public')->url($path),
            ])->values(),
            'years_experience' => $this->years_experience,
            'happy_clients' => $this->happy_clients,
            'expert_staff' => $this->expert_staff,
            'services_count' => $this->services_count,
            'updated_at' => $this->updated_at,
        ];
    }
}
