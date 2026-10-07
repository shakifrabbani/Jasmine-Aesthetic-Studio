<?php

declare(strict_types=1);

namespace App\Services;

use App\Enums\PricingPlanStatus;
use App\Models\PricingPlan;
use App\Models\User;
use App\Repositories\Interfaces\PricingPlanRepositoryInterface;
use App\Services\Interfaces\ActivityLogServiceInterface;
use App\Services\Interfaces\PricingPlanServiceInterface;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Str;

final class PricingPlanService implements PricingPlanServiceInterface
{
    public function __construct(
        private readonly PricingPlanRepositoryInterface $repository,
        private readonly ActivityLogServiceInterface $activityLog,
    ) {}

    public function list(int $perPage = 15): LengthAwarePaginator
    {
        return $this->repository->paginate($perPage);
    }

    public function trashed(int $perPage = 15): LengthAwarePaginator
    {
        return $this->repository->paginateTrashed($perPage);
    }

    public function find(string $uuid): PricingPlan
    {
        return $this->repository->findByUuid($uuid)
            ?? throw (new ModelNotFoundException)->setModel(PricingPlan::class, [$uuid]);
    }

    public function create(array $data, ?User $actor): PricingPlan
    {
        $data['slug'] = $this->resolveSlug($data['name'], $data['slug'] ?? null);
        $data['display_order'] ??= $this->repository->nextDisplayOrder();

        /** @var PricingPlan $plan */
        $plan = $this->repository->create($data);

        $this->activityLog->log($actor, 'pricing_plan.created', "New pricing plan \"{$plan->name}\" created", $plan);

        return $plan;
    }

    public function update(string $uuid, array $data, ?User $actor): PricingPlan
    {
        $existing = $this->find($uuid);

        $data['slug'] = $data['slug']
            ?? ($data['name'] !== $existing->name ? $this->resolveSlug($data['name'], null, $uuid) : $existing->slug);

        $plan = $this->repository->updateByUuid($uuid, $data);

        $this->activityLog->log($actor, 'pricing_plan.updated', "Pricing plan \"{$plan->name}\" was updated", $plan);

        return $plan;
    }

    public function delete(string $uuid, ?User $actor): void
    {
        $plan = $this->find($uuid);

        $this->repository->deleteByUuid($uuid);

        $this->activityLog->log($actor, 'pricing_plan.deleted', "Pricing plan \"{$plan->name}\" was deleted", $plan);
    }

    public function restore(string $uuid, ?User $actor): PricingPlan
    {
        $this->repository->restoreByUuid($uuid);
        $plan = $this->find($uuid);

        $this->activityLog->log($actor, 'pricing_plan.restored', "Pricing plan \"{$plan->name}\" was restored", $plan);

        return $plan;
    }

    public function duplicate(string $uuid, ?User $actor): PricingPlan
    {
        $original = $this->find($uuid);
        $name = "{$original->name} (Copy)";

        /** @var PricingPlan $copy */
        $copy = $this->repository->create([
            'name' => $name,
            'slug' => $this->resolveSlug($name, null),
            'short_description' => $original->short_description,
            'description' => $original->description,
            'price' => $original->price,
            'billing_period' => $original->billing_period->value,
            'currency' => $original->currency,
            'features' => $original->features,
            // A duplicate is a starting point for a tweak, not a live
            // second "most popular"/"featured" plan — reviewed manually
            // before it goes live (hence status is forced to draft too).
            'is_popular' => false,
            'is_featured' => false,
            'badge_text' => $original->badge_text,
            'cta_text' => $original->cta_text,
            'cta_url' => $original->cta_url,
            'display_order' => $this->repository->nextDisplayOrder(),
            'status' => PricingPlanStatus::Draft->value,
            'seo_title' => $original->seo_title,
            'seo_description' => $original->seo_description,
        ]);

        $this->activityLog->log($actor, 'pricing_plan.duplicated', "Pricing plan \"{$original->name}\" was duplicated", $copy);

        return $copy;
    }

    public function reorder(array $orderedUuids, ?User $actor): void
    {
        $this->repository->reorder($orderedUuids);

        $this->activityLog->log($actor, 'pricing_plan.reordered', 'Pricing plans were reordered');
    }

    public function bulkDelete(array $uuids, ?User $actor): int
    {
        $count = $this->repository->bulkDeleteByUuids($uuids);

        $this->activityLog->log($actor, 'pricing_plan.bulk_deleted', "{$count} pricing plan(s) deleted in bulk");

        return $count;
    }

    public function bulkUpdateStatus(array $uuids, string $status, ?User $actor): int
    {
        $count = $this->repository->bulkUpdateStatusByUuids($uuids, $status);

        $this->activityLog->log($actor, 'pricing_plan.bulk_status_updated', "{$count} pricing plan(s) marked as {$status} in bulk");

        return $count;
    }

    private function resolveSlug(string $name, ?string $provided, ?string $exceptUuid = null): string
    {
        if ($provided) {
            return $provided;
        }

        $base = Str::slug($name);
        $slug = $base;
        $suffix = 1;

        while ($this->repository->slugExists($slug, $exceptUuid)) {
            $suffix++;
            $slug = "{$base}-{$suffix}";
        }

        return $slug;
    }
}
