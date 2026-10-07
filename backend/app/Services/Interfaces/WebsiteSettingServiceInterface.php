<?php

declare(strict_types=1);

namespace App\Services\Interfaces;

use App\Models\User;
use App\Models\WebsiteSetting;
use Illuminate\Http\UploadedFile;

interface WebsiteSettingServiceInterface
{
    /** Always exactly one row — created on first access if it doesn't exist yet. */
    public function get(): WebsiteSetting;

    public function update(array $data, ?UploadedFile $logo, ?UploadedFile $favicon, ?UploadedFile $kioskMedia, bool $clearKioskMedia, ?User $actor): WebsiteSetting;
}
