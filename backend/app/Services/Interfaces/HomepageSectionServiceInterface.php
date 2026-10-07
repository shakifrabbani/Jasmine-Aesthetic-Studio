<?php

declare(strict_types=1);

namespace App\Services\Interfaces;

use App\Models\HomepageSection;
use App\Models\User;
use Illuminate\Database\Eloquent\Collection;

interface HomepageSectionServiceInterface
{
    /** All section configs, in display order — a fixed, seeded set (no create/delete). */
    public function all(): Collection;

    public function find(string $sectionKey): HomepageSection;

    public function update(string $sectionKey, array $data, ?User $actor): HomepageSection;
}
