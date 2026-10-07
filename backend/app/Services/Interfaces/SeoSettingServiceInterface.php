<?php

declare(strict_types=1);

namespace App\Services\Interfaces;

use App\Models\SeoSetting;
use App\Models\User;
use Illuminate\Http\UploadedFile;

interface SeoSettingServiceInterface
{
    /** Always exactly one row — created on first access if it doesn't exist yet. */
    public function get(): SeoSetting;

    public function update(array $data, ?UploadedFile $ogImage, ?UploadedFile $favicon, ?User $actor): SeoSetting;
}
