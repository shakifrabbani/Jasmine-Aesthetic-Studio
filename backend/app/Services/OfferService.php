<?php

declare(strict_types=1);

namespace App\Services;

use App\Enums\OfferStatus;
use App\Models\Offer;
use App\Models\Service;
use App\Models\User;
use App\Repositories\Interfaces\OfferRepositoryInterface;
use App\Services\Interfaces\ActivityLogServiceInterface;
use App\Services\Interfaces\FileUploadServiceInterface;
use App\Services\Interfaces\OfferServiceInterface;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Http\UploadedFile;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

final class OfferService implements OfferServiceInterface
{
    private const string BANNER_DIRECTORY = 'offers/banners';

    private const string THUMBNAIL_DIRECTORY = 'offers/thumbnails';

    public function __construct(
        private readonly OfferRepositoryInterface $repository,
        private readonly FileUploadServiceInterface $fileUpload,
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

    public function find(string $uuid): Offer
    {
        return $this->repository->findByUuid($uuid)
            ?? throw (new ModelNotFoundException)->setModel(Offer::class, [$uuid]);
    }

    public function create(array $data, ?UploadedFile $banner, ?UploadedFile $thumbnail, ?User $actor): Offer
    {
        $data['slug'] = $this->resolveSlug($data['name'], $data['slug'] ?? null);
        // `display_order` is NOT NULL with a DB default of 0 — but that
        // default only applies when the column is omitted from the INSERT,
        // not when an explicit NULL is passed (which is what an empty
        // "Display Order" form field becomes after Laravel's
        // ConvertEmptyStringsToNull middleware runs). Coalesce here so a
        // blank field doesn't crash the insert.
        $data['display_order'] ??= 0;
        $serviceUuids = Arr::pull($data, 'service_uuids', []);

        if ($banner) {
            $data['banner_image_path'] = $this->fileUpload->uploadImage($banner, self::BANNER_DIRECTORY);
        }
        if ($thumbnail) {
            $data['thumbnail_path'] = $this->fileUpload->uploadImage($thumbnail, self::THUMBNAIL_DIRECTORY);
        }

        $offer = DB::transaction(function () use ($data, $serviceUuids) {
            /** @var Offer $offer */
            $offer = $this->repository->create($data);
            $offer->services()->sync($this->resolveServiceIds($serviceUuids));

            return $offer;
        });
        $offer = $this->find($offer->uuid);

        $this->activityLog->log($actor, 'offer.created', "New offer \"{$offer->name}\" created", $offer);

        return $offer;
    }

    public function update(string $uuid, array $data, ?UploadedFile $banner, ?UploadedFile $thumbnail, ?User $actor): Offer
    {
        $existing = $this->find(uuid: $uuid);

        $data['slug'] = $data['slug']
            ?? ($data['name'] !== $existing->name ? $this->resolveSlug($data['name'], null, $uuid) : $existing->slug);

        $data['display_order'] ??= 0;
        $serviceUuidsProvided = array_key_exists('service_uuids', $data);
        $serviceUuids = Arr::pull($data, 'service_uuids', []);

        if ($banner) {
            $this->fileUpload->delete($existing->banner_image_path);
            $data['banner_image_path'] = $this->fileUpload->uploadImage($banner, self::BANNER_DIRECTORY);
        }
        if ($thumbnail) {
            $this->fileUpload->delete($existing->thumbnail_path);
            $data['thumbnail_path'] = $this->fileUpload->uploadImage($thumbnail, self::THUMBNAIL_DIRECTORY);
        }

        $offer = DB::transaction(function () use ($uuid, $data, $serviceUuidsProvided, $serviceUuids) {
            $offer = $this->repository->updateByUuid($uuid, $data);
            if ($serviceUuidsProvided) {
                $offer->services()->sync($this->resolveServiceIds($serviceUuids));
            }

            return $offer;
        });
        $offer = $this->find($offer->uuid);

        $this->activityLog->log($actor, 'offer.updated', "Offer \"{$offer->name}\" was updated", $offer);

        return $offer;
    }

    public function delete(string $uuid, ?User $actor): void
    {
        $offer = $this->find($uuid);

        $this->repository->deleteByUuid($uuid);

        $this->activityLog->log($actor, 'offer.deleted', "Offer \"{$offer->name}\" was deleted", $offer);
    }

    public function restore(string $uuid, ?User $actor): Offer
    {
        $this->repository->restoreByUuid($uuid);
        $offer = $this->find($uuid);

        $this->activityLog->log($actor, 'offer.restored', "Offer \"{$offer->name}\" was restored", $offer);

        return $offer;
    }

    public function duplicate(string $uuid, ?User $actor): Offer
    {
        $original = $this->find($uuid);
        $name = "{$original->name} (Copy)";

        $copy = DB::transaction(function () use ($original, $name) {
            /** @var Offer $copy */
            $copy = $this->repository->create([
                'name' => $name,
                'slug' => $this->resolveSlug($name, null),
                'description' => $original->description,
                'discount_type' => $original->discount_type->value,
                'discount_value' => $original->discount_value,
                'starts_at' => $original->starts_at,
                'ends_at' => $original->ends_at,
                'coupon_code' => $original->coupon_code,
                'usage_limit' => $original->usage_limit,
                'usage_count' => 0,
                'min_order_value' => $original->min_order_value,
                // Forced off — a duplicate is a starting point to tweak
                // (e.g. a follow-up offer), not a second live copy of the
                // same promotion.
                'status' => OfferStatus::Inactive->value,
                'is_featured' => false,
                'display_order' => $original->display_order,
                'cta_text' => $original->cta_text,
                'cta_url' => $original->cta_url,
            ]);
            $copy->services()->sync($original->services->pluck('id')->all());

            return $copy;
        });
        $copy = $this->find($copy->uuid);

        $this->activityLog->log($actor, 'offer.duplicated', "Offer \"{$original->name}\" was duplicated", $copy);

        return $copy;
    }

    public function activate(string $uuid, ?User $actor): Offer
    {
        $offer = $this->repository->updateByUuid($uuid, ['status' => OfferStatus::Active->value]);

        $this->activityLog->log($actor, 'offer.activated', "Offer \"{$offer->name}\" was activated", $offer);

        return $offer;
    }

    public function deactivate(string $uuid, ?User $actor): Offer
    {
        $offer = $this->repository->updateByUuid($uuid, ['status' => OfferStatus::Inactive->value]);

        $this->activityLog->log($actor, 'offer.deactivated', "Offer \"{$offer->name}\" was deactivated", $offer);

        return $offer;
    }

    /**
     * @param  string[]  $uuids
     * @return int[]
     */
    private function resolveServiceIds(array $uuids): array
    {
        if ($uuids === []) {
            return [];
        }

        return Service::query()->whereIn('uuid', $uuids)->pluck('id')->all();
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
