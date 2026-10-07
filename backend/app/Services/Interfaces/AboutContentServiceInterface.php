<?php

declare(strict_types=1);

namespace App\Services\Interfaces;

use App\Models\AboutContent;
use App\Models\User;

interface AboutContentServiceInterface
{
    /** Always exactly one row — created on first access if it doesn't exist yet. */
    public function get(): AboutContent;

    /**
     * @param  \Illuminate\Http\UploadedFile[]  $newImages  appended to the existing set
     * @param  string[]  $removeImages  existing image paths to drop
     */
    public function update(array $data, array $newImages, array $removeImages, ?User $actor): AboutContent;
}
