<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Enums\StockMovementType;
use App\Http\Controllers\Controller;
use App\Http\Requests\Product\AdjustStockRequest;
use App\Http\Requests\Product\StoreProductRequest;
use App\Http\Requests\Product\UpdateProductRequest;
use App\Http\Resources\PosProductResource;
use App\Http\Resources\ProductResource;
use App\Http\Resources\ProductStockMovementResource;
use App\Services\Interfaces\ProductServiceInterface;
use App\Services\Interfaces\ProductStockServiceInterface;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * A branch's products: managed in the admin panel by the Super Admin (for any
 * branch) and a Branch Admin (their own), sold at the branch's till
 * (GET /pos/products → POST /pos/checkout).
 *
 * The update route is PUT, but a client uploading a replacement image sends
 * it as POST with `_method=PUT` — see ServiceController's docblock for why.
 */
class ProductController extends Controller
{
    public function __construct(
        private readonly ProductServiceInterface $products,
        private readonly ProductStockServiceInterface $stock,
    ) {}

    public function index(): JsonResponse
    {
        $perPage = (int) request()->integer('per_page', 15);

        return $this->success(ProductResource::collection($this->products->list($perPage)), 'Products retrieved successfully.');
    }

    public function show(string $product): JsonResponse
    {
        return $this->success(new ProductResource($this->products->find($product)), 'Product retrieved successfully.');
    }

    public function store(StoreProductRequest $request): JsonResponse
    {
        $product = $this->products->create($request->safe()->except('image'), $request->file('image'), $request->user());

        return $this->created(new ProductResource($product), 'Product created successfully.');
    }

    public function update(UpdateProductRequest $request, string $product): JsonResponse
    {
        $updated = $this->products->update($product, $request->safe()->except('image'), $request->file('image'), $request->user());

        return $this->success(new ProductResource($updated), 'Product updated successfully.');
    }

    public function destroy(Request $request, string $product): JsonResponse
    {
        $this->products->delete($product, $request->user());

        return $this->deleted('Product deleted successfully.');
    }

    /** Restock, or correct the count: a signed change, recorded with who made it. */
    public function adjustStock(AdjustStockRequest $request, string $product): JsonResponse
    {
        $updated = $this->products->adjustStock(
            $product,
            (int) $request->validated('change'),
            StockMovementType::from($request->validated('type')),
            $request->validated('note'),
            $request->user(),
        );

        return $this->success(new ProductResource($updated), 'Stock updated successfully.');
    }

    /** The product's stock history, newest first. */
    public function movements(string $product): JsonResponse
    {
        $perPage = (int) request()->integer('per_page', 15);

        return $this->success(
            ProductStockMovementResource::collection($this->stock->history($this->products->find($product), $perPage)),
            'Stock history retrieved successfully.',
        );
    }

    /** What this branch's till can sell: its active products, with what is left. */
    public function forPos(): JsonResponse
    {
        return $this->success(PosProductResource::collection($this->products->forSale()), 'Products retrieved successfully.');
    }
}
