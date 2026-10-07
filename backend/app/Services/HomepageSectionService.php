<?php

declare(strict_types=1);

namespace App\Services;

use App\Models\HomepageSection;
use App\Models\User;
use App\Services\Interfaces\ActivityLogServiceInterface;
use App\Services\Interfaces\HomepageSectionServiceInterface;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\ModelNotFoundException;

final class HomepageSectionService implements HomepageSectionServiceInterface
{
    public function __construct(private readonly ActivityLogServiceInterface $activityLog) {}

    public function all(): Collection
    {
        return HomepageSection::query()->orderBy('display_order')->get();
    }

    public function find(string $sectionKey): HomepageSection
    {
        return HomepageSection::query()->where('section_key', $sectionKey)->first()
            ?? throw (new ModelNotFoundException)->setModel(HomepageSection::class, [$sectionKey]);
    }

    public function update(string $sectionKey, array $data, ?User $actor): HomepageSection
    {
        $section = $this->find($sectionKey);
        $section->update($data);
        $section = $section->fresh() ?? $section;

        $this->activityLog->log($actor, 'homepage_section.updated', "Homepage section \"{$sectionKey}\" was updated", $section);

        return $section;
    }
}
