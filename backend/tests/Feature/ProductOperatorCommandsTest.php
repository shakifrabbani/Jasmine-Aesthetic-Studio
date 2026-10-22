<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Product;
use App\Models\ProductStockMovement;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/**
 * The operator's clean-up commands know about products: a tryout's sales
 * give their units back, a purged branch takes its products with it, and a
 * fresh start leaves no product without a branch.
 */
class ProductOperatorCommandsTest extends TestCase
{
    use RefreshDatabase;

    private function stone(Branch $branch, int $stock = 100): Product
    {
        $product = Product::factory()->forBranch($branch)->create(['name' => 'Nail Stone', 'price' => 50, 'stock_quantity' => $stock]);
        // Opening stock, as the admin's "add product" records it.
        $this->actingAsBranchAdmin($branch);
        $this->postJson("/api/v1/products/{$product->uuid}/stock", ['type' => 'restock', 'change' => 0 + 1])->assertOk();

        return $product->fresh();
    }

    private function sellAt(Branch $branch, Product $product, int $quantity): string
    {
        $this->actingAsPosUser($branch);

        return $this->postJson('/api/v1/pos/checkout', $this->posSale([
            'products' => [['uuid' => $product->uuid, 'quantity' => $quantity]], 'payment_method' => 'cash',
        ], $branch))->assertCreated()->json('data.invoice.uuid');
    }

    private function stockOf(Product $product): int
    {
        return Product::withoutGlobalScopes()->whereKey($product->id)->value('stock_quantity');
    }

    public function test_clearing_test_data_gives_the_tryouts_units_back_and_keeps_restocks(): void
    {
        $stone = $this->stone($this->defaultBranch, 100);   // 101 after the restock of 1
        $this->sellAt($this->defaultBranch, $stone, 10);
        $voided = $this->sellAt($this->defaultBranch, $stone, 5);
        $this->actingAsBranchAdmin($this->defaultBranch);
        $this->postJson("/api/v1/invoices/{$voided}/void", ['reason' => 'Test'])->assertOk();
        $this->assertSame(91, $this->stockOf($stone));

        $this->artisan('data:clear-test --force')->assertSuccessful();

        $this->assertSame(101, $this->stockOf($stone), 'only the tryout sale is undone; the restock stays');
        $this->assertSame(['restock'], ProductStockMovement::query()->pluck('type')->map(fn ($t) => $t->value)->all());
        $this->assertNotNull(Product::query()->find($stone->id), 'products themselves are kept');
    }

    public function test_purging_a_branch_removes_its_products_and_their_history_only(): void
    {
        $test = Branch::factory()->create(['code' => 'TST']);
        $mine = $this->stone($this->defaultBranch);
        $theirs = $this->stone($test);
        $this->sellAt($test, $theirs, 3);

        $this->artisan('branch:purge TST')->expectsOutputToContain('products')->assertSuccessful();
        $this->assertNotNull(Product::withoutGlobalScopes()->find($theirs->id), 'a dry run deletes nothing');

        $this->artisan('branch:purge TST --force')->assertSuccessful();

        $this->assertNull(Product::withoutGlobalScopes()->withTrashed()->find($theirs->id));
        $this->assertSame(0, ProductStockMovement::query()->where('branch_id', $test->id)->count());
        $this->assertNotNull(Product::withoutGlobalScopes()->find($mine->id));
        $this->assertSame(1, ProductStockMovement::query()->where('branch_id', $this->defaultBranch->id)->count());
    }

    public function test_a_fresh_start_removes_every_product_with_its_branch(): void
    {
        $owner = User::factory()->create(['email' => 'owner@salon.test']);
        $city = Branch::factory()->create(['code' => 'CITY']);
        $this->sellAt($city, $this->stone($city), 2);
        $this->stone($this->defaultBranch)->delete();   // a soft-deleted one too

        $this->artisan('salon:fresh-start --keep-branch=none --force')->assertSuccessful();

        $this->assertSame([0, 0, 0], [DB::table('products')->count(), DB::table('product_stock_movements')->count(), DB::table('branches')->count()]);
        $this->assertSame(['owner@salon.test'], DB::table('users')->pluck('email')->all());
        $this->assertNotNull($owner);
    }
}
