<?php

declare(strict_types=1);

namespace App\Services;

use App\Enums\StockMovementType;
use App\Models\Product;
use App\Models\User;
use App\Repositories\Interfaces\ProductRepositoryInterface;
use App\Services\Interfaces\ActivityLogServiceInterface;
use App\Services\Interfaces\FileUploadServiceInterface;
use App\Services\Interfaces\ProductServiceInterface;
use App\Services\Interfaces\ProductStockServiceInterface;
use App\Support\BranchContext;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Http\UploadedFile;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * A branch's products. Like staff, a product belongs to one branch: a Branch
 * Admin's are always their own branch's (the branch scope makes any other
 * branch's a 404), and the Super Admin names the branch when adding one.
 * What is on the shelf is never edited here — it moves through
 * ProductStockService so the ledger always explains the number.
 */
final class ProductService implements ProductServiceInterface
{
    private const string IMAGE_DIRECTORY = 'products';

    public function __construct(
        private readonly ProductRepositoryInterface $repository,
        private readonly ProductStockServiceInterface $stock,
        private readonly FileUploadServiceInterface $fileUpload,
        private readonly ActivityLogServiceInterface $activityLog,
        private readonly BranchContext $branchContext,
    ) {}

    public function list(int $perPage = 15): LengthAwarePaginator
    {
        return $this->repository->paginate($perPage);
    }

    public function find(string $uuid): Product
    {
        return $this->repository->findByUuid($uuid)
            ?? throw (new ModelNotFoundException)->setModel(Product::class, [$uuid]);
    }

    public function create(array $data, ?UploadedFile $image, ?User $actor): Product
    {
        $branchId = $this->branchContext->resolveForWrite($data['branch_uuid'] ?? null)->getKey();
        $this->assertSkuFree($branchId, $data['sku'] ?? null);

        $data['branch_id'] = $branchId;
        $data['track_stock'] = (bool) ($data['track_stock'] ?? true);
        // Units are only counted for a product that counts them.
        $data['stock_quantity'] = $data['track_stock'] ? (int) ($data['stock_quantity'] ?? 0) : 0;
        if ($image) {
            $data['image_path'] = $this->fileUpload->uploadImage($image, self::IMAGE_DIRECTORY);
        }

        $product = DB::transaction(function () use ($data, $actor): Product {
            /** @var Product $product */
            $product = $this->repository->create(Arr::except($data, ['image', 'branch_uuid']));
            $this->stock->recordOpening($product, $actor);

            return $product;
        });

        $this->activityLog->log($actor, 'product.created', "New product \"{$product->name}\" added", $product);

        return $this->find($product->uuid);
    }

    public function update(string $uuid, array $data, ?UploadedFile $image, ?User $actor): Product
    {
        $existing = $this->find($uuid);
        $this->assertSkuFree($existing->branch_id, $data['sku'] ?? null, $existing->getKey());

        // The branch and the stock level are not editable here: a product
        // stays where it was added, and stock changes through the ledger.
        $attributes = Arr::except($data, ['image', 'branch_uuid', 'stock_quantity']);

        if ($image) {
            $this->fileUpload->delete($existing->image_path);
            $attributes['image_path'] = $this->fileUpload->uploadImage($image, self::IMAGE_DIRECTORY);
        }

        $product = $this->repository->updateByUuid($uuid, $attributes);

        $this->activityLog->log($actor, 'product.updated', "Product \"{$product->name}\" was updated", $product);

        return $product;
    }

    public function delete(string $uuid, ?User $actor): void
    {
        $product = $this->find($uuid);

        $this->repository->deleteByUuid($uuid);

        $this->activityLog->log($actor, 'product.deleted', "Product \"{$product->name}\" was deleted", $product);
    }

    public function adjustStock(string $uuid, int $change, StockMovementType $type, ?string $note, ?User $actor): Product
    {
        $product = $this->find($uuid);

        $this->stock->adjust($product, $change, $type, $note, $actor);

        return $this->find($uuid);
    }

    public function forSale(): Collection
    {
        return $this->repository->forSale();
    }

    /** One SKU per product at a branch (blank is fine; deleted products don't count). */
    private function assertSkuFree(int $branchId, ?string $sku, ?int $exceptId = null): void
    {
        if ($sku !== null && $sku !== '' && $this->repository->skuTaken($branchId, $sku, $exceptId)) {
            throw ValidationException::withMessages(['sku' => ['Another product at this branch already uses this code.']]);
        }
    }
}
