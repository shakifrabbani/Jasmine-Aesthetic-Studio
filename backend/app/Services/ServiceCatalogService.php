<?php

declare(strict_types=1);

namespace App\Services;

use App\Models\Branch;
use App\Models\Service;
use App\Models\User;
use App\Repositories\Interfaces\ServiceRepositoryInterface;
use App\Services\Interfaces\ActivityLogServiceInterface;
use App\Services\Interfaces\BranchMenuServiceInterface;
use App\Services\Interfaces\FileUploadServiceInterface;
use App\Services\Interfaces\ServiceCatalogServiceInterface;
use App\Support\BranchContext;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Http\UploadedFile;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

final class ServiceCatalogService implements ServiceCatalogServiceInterface
{
    private const string IMAGE_DIRECTORY = 'services';

    public function __construct(
        private readonly ServiceRepositoryInterface $repository,
        private readonly FileUploadServiceInterface $fileUpload,
        private readonly ActivityLogServiceInterface $activityLog,
        private readonly BranchContext $branchContext,
        private readonly BranchMenuServiceInterface $branchMenu,
    ) {}

    /**
     * With a branch in context (a Branch Admin, or the Super Admin focused on
     * a branch) this is that branch's menu — salon items at its prices plus
     * its own items — unless $salonOnly asks for the salon menu (the Super
     * Admin's catalogue pages). With no branch it's always the salon menu.
     */
    public function list(int $perPage = 15, bool $salonOnly = false, bool $includeHidden = false): LengthAwarePaginator
    {
        $branch = $this->branchContext->branch();

        return $this->repository->paginateScoped($perPage, fn (Builder $query): Builder => $salonOnly || ! $branch
            ? $query->whereNull('services.branch_id')
            : $this->branchMenu->scopeToBranch($query, $branch, $includeHidden));
    }

    public function trashed(int $perPage = 15): LengthAwarePaginator
    {
        return $this->repository->paginateTrashed($perPage);
    }

    public function find(string $uuid): Service
    {
        return $this->repository->findByUuid($uuid)
            ?? throw (new ModelNotFoundException)->setModel(Service::class, [$uuid]);
    }

    public function create(array $data, ?UploadedFile $image, ?User $actor): Service
    {
        $data['branch_id'] = $this->owningBranchId($actor, $data['branch_uuid'] ?? null);
        unset($data['branch_uuid']);
        $data['slug'] = $this->resolveSlug($data['name'], $data['slug'] ?? null);

        if ($image) {
            $data['image_path'] = $this->fileUpload->uploadImage($image, self::IMAGE_DIRECTORY);
        }

        $service = DB::transaction(function () use ($data) {
            /** @var Service */
            return $this->repository->create(Arr::except($data, ['image']));
        });

        $this->bustPublicServicesCache();
        $where = $service->branch_id ? ' to '.$service->branch?->name.'\'s menu' : ' to the salon menu';
        $this->activityLog->log($actor, 'service.created', "New service \"{$service->name}\" added{$where}", $service);

        return $service;
    }

    public function update(string $uuid, array $data, ?UploadedFile $image, ?User $actor): Service
    {
        $existing = $this->find($uuid);
        $this->assertMayManage($existing, $actor);
        // Which menu an item belongs to never changes after it's created.
        unset($data['branch_uuid'], $data['branch_id']);

        // Only regenerate the slug if the name actually changed and the
        // caller didn't supply one explicitly — an admin's manually-chosen
        // slug shouldn't shift under them just because they fixed a typo
        // in the name.
        $data['slug'] = $data['slug']
            ?? ($data['name'] !== $existing->name ? $this->resolveSlug($data['name'], null, $uuid) : $existing->slug);

        if ($image) {
            $this->fileUpload->delete($existing->image_path);
            $data['image_path'] = $this->fileUpload->uploadImage($image, self::IMAGE_DIRECTORY);
        }

        $service = DB::transaction(
            fn () => $this->repository->updateByUuid($uuid, Arr::except($data, ['image'])),
        );

        $this->bustPublicServicesCache();
        $this->activityLog->log($actor, 'service.updated', "Service \"{$service->name}\" was updated", $service);

        return $service;
    }

    public function delete(string $uuid, ?User $actor): void
    {
        $service = $this->find($uuid);
        $this->assertMayManage($service, $actor);

        $this->repository->deleteByUuid($uuid);

        $this->bustPublicServicesCache();
        $this->activityLog->log($actor, 'service.deleted', "Service \"{$service->name}\" was deleted", $service);
    }

    public function restore(string $uuid, ?User $actor): Service
    {
        $this->repository->restoreByUuid($uuid);
        $service = $this->find($uuid);

        $this->bustPublicServicesCache();
        $this->activityLog->log($actor, 'service.restored', "Service \"{$service->name}\" was restored", $service);

        return $service;
    }

    public function bulkDelete(array $uuids, ?User $actor): int
    {
        $count = $this->repository->bulkDeleteByUuids($uuids);

        $this->bustPublicServicesCache();
        $this->activityLog->log($actor, 'service.bulk_deleted', "{$count} service(s) deleted in bulk");

        return $count;
    }

    public function bulkUpdateStatus(array $uuids, string $status, ?User $actor): int
    {
        $count = $this->repository->bulkUpdateStatusByUuids($uuids, $status);

        $this->bustPublicServicesCache();
        $this->activityLog->log($actor, 'service.bulk_status_updated', "{$count} service(s) marked as {$status} in bulk");

        return $count;
    }

    public function categories(): array
    {
        return $this->repository->distinctCategories();
    }

    /**
     * PublicContentService::services() caches its result keyed by version —
     * bumping the version (rather than deleting one specific cache key)
     * invalidates every cached filter combination (category/gender/featured)
     * at once, from every write path here including the bulk ones.
     */
    /**
     * A Branch Admin's new items go on their own branch's menu. The Super
     * Admin adds to the salon menu, or to one branch's when it names one.
     */
    private function owningBranchId(?User $actor, ?string $branchUuid): ?int
    {
        if ($actor && ! $actor->isSuperAdmin()) {
            return $actor->branch_id;
        }

        return $branchUuid ? Branch::query()->where('uuid', $branchUuid)->value('id') : null;
    }

    /** The Super Admin manages every item; a Branch Admin only their branch's own. */
    private function assertMayManage(Service $service, ?User $actor): void
    {
        if (! $actor || $actor->isSuperAdmin()) {
            return;
        }

        if ($service->branch_id === null) {
            throw new AuthorizationException('This is on the salon menu, which the Super Admin manages. You can set your branch\'s own price for it or hide it at your branch.');
        }

        if ($service->branch_id !== $actor->branch_id) {
            throw (new ModelNotFoundException)->setModel(Service::class, [$service->uuid]);
        }
    }

    private function bustPublicServicesCache(): void
    {
        PublicContentService::forgetServicesCache();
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
