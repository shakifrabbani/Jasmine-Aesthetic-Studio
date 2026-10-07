<?php

declare(strict_types=1);

namespace App\Services\Interfaces;

use App\Models\PageSeo;
use App\Models\User;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Http\UploadedFile;

interface PageSeoServiceInterface
{
    /** All per-page SEO rows — a fixed, seeded set (no create/delete). */
    public function all(): Collection;

    public function find(string $pageKey): PageSeo;

    public function update(string $pageKey, array $data, ?UploadedFile $ogImage, ?User $actor): PageSeo;
}
