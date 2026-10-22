<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Product;
use App\Models\ProductStockMovement;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/**
 * Products are managed in the admin panel — by the Super Admin for any branch
 * and by a Branch Admin for their own — and each belongs to one branch with
 * its own price and stock. Stock only moves through recorded changes.
 */
class ProductManagementTest extends TestCase
{
    use RefreshDatabase;

    private function product(array $attributes = [], ?Branch $branch = null): Product
    {
        return Product::factory()->forBranch($branch ?? $this->defaultBranch)->create($attributes);
    }

    private function payload(array $overrides = []): array
    {
        return array_merge(['name' => 'Nail Stone', 'price' => 50, 'stock_quantity' => 100, 'sku' => 'STONE-1'], $overrides);
    }

    public function test_a_branch_admin_adds_a_product_to_their_own_branch_with_opening_stock(): void
    {
        $admin = $this->actingAsBranchAdmin($this->defaultBranch);

        $response = $this->postJson('/api/v1/products', $this->payload())
            ->assertCreated()
            ->assertJsonPath('data.name', 'Nail Stone')
            ->assertJsonPath('data.price', 50)
            ->assertJsonPath('data.stock_quantity', 100)
            ->assertJsonPath('data.track_stock', true)
            ->assertJsonPath('data.is_active', true)
            ->assertJsonPath('data.branch.uuid', $this->defaultBranch->uuid);

        $product = Product::query()->where('uuid', $response->json('data.uuid'))->firstOrFail();
        $this->assertSame($this->defaultBranch->id, $product->branch_id);

        $movement = ProductStockMovement::query()->where('product_id', $product->id)->sole();
        $this->assertSame(['opening', 100, 100, $admin->id], [$movement->type->value, $movement->quantity_change, $movement->balance_after, $movement->user_id]);
    }

    public function test_the_super_admin_names_the_branch_when_there_is_more_than_one(): void
    {
        $city = Branch::factory()->create(['code' => 'CITY', 'name' => 'City Branch']);
        $this->actingAsSuperAdmin();

        $this->postJson('/api/v1/products', $this->payload())->assertStatus(422)->assertJsonValidationErrors('branch_uuid');

        $this->postJson('/api/v1/products', $this->payload(['branch_uuid' => $city->uuid]))
            ->assertCreated()
            ->assertJsonPath('data.branch.code', 'CITY');
        $this->assertSame($city->id, Product::query()->sole()->branch_id);
    }

    public function test_a_branch_admin_cannot_put_a_product_on_another_branch(): void
    {
        $city = Branch::factory()->create(['code' => 'CITY']);
        $this->actingAsBranchAdmin($this->defaultBranch);

        $this->postJson('/api/v1/products', $this->payload(['branch_uuid' => $city->uuid]))->assertCreated();

        $this->assertSame($this->defaultBranch->id, Product::query()->withoutGlobalScopes()->sole()->branch_id, 'always their own branch');
    }

    public function test_each_branch_sees_and_changes_only_its_own_products(): void
    {
        $city = Branch::factory()->create(['code' => 'CITY']);
        $mine = $this->product(['name' => 'Mine']);
        $theirs = $this->product(['name' => 'Theirs'], $city);

        $this->actingAsBranchAdmin($this->defaultBranch);
        $this->assertSame(['Mine'], collect($this->getJson('/api/v1/products')->assertOk()->json('data'))->pluck('name')->all());
        $this->getJson("/api/v1/products/{$theirs->uuid}")->assertNotFound();
        $this->putJson("/api/v1/products/{$theirs->uuid}", ['name' => 'Hacked', 'price' => 1])->assertNotFound();
        $this->deleteJson("/api/v1/products/{$theirs->uuid}")->assertNotFound();
        $this->postJson("/api/v1/products/{$theirs->uuid}/stock", ['type' => 'restock', 'change' => 5])->assertNotFound();
        $this->assertSame('Theirs', $theirs->fresh()->name);

        $this->actingAsSuperAdmin();
        $this->assertEqualsCanonicalizing(['Mine', 'Theirs'], collect($this->getJson('/api/v1/products')->json('data'))->pluck('name')->all());
        $this->getJson("/api/v1/products/{$mine->uuid}")->assertOk();
    }

    public function test_a_code_is_unique_within_a_branch_only(): void
    {
        $city = Branch::factory()->create(['code' => 'CITY']);
        $this->product(['sku' => 'STONE-1']);
        $this->product(['sku' => null]);
        $this->actingAsBranchAdmin($this->defaultBranch);

        $this->postJson('/api/v1/products', $this->payload(['sku' => 'STONE-1']))->assertStatus(422)->assertJsonValidationErrors('sku');
        $this->postJson('/api/v1/products', $this->payload(['sku' => '']))->assertCreated();
        $this->postJson('/api/v1/products', $this->payload(['sku' => '', 'name' => 'Other']))->assertCreated();

        $this->actingAsSuperAdmin();
        $this->postJson('/api/v1/products', $this->payload(['sku' => 'STONE-1', 'branch_uuid' => $city->uuid]))->assertCreated();
    }

    public function test_editing_a_product_cannot_change_its_stock_or_branch(): void
    {
        $city = Branch::factory()->create(['code' => 'CITY']);
        $product = $this->product(['price' => 50, 'stock_quantity' => 20]);
        $this->actingAsBranchAdmin($this->defaultBranch);

        $this->putJson("/api/v1/products/{$product->uuid}", ['name' => 'Nail Stone Pro', 'price' => 75])
            ->assertOk()
            ->assertJsonPath('data.name', 'Nail Stone Pro')
            ->assertJsonPath('data.price', 75)
            ->assertJsonPath('data.stock_quantity', 20);

        $this->putJson("/api/v1/products/{$product->uuid}", ['name' => 'X', 'price' => 75, 'stock_quantity' => 999])->assertStatus(422)->assertJsonValidationErrors('stock_quantity');
        $this->putJson("/api/v1/products/{$product->uuid}", ['name' => 'X', 'price' => 75, 'branch_uuid' => $city->uuid])->assertStatus(422)->assertJsonValidationErrors('branch_uuid');
        $this->putJson("/api/v1/products/{$product->uuid}", ['name' => 'X', 'price' => 0])->assertStatus(422)->assertJsonValidationErrors('price');

        $this->assertSame(20, $product->fresh()->stock_quantity);
    }

    public function test_stock_changes_are_recorded_and_can_never_go_below_zero(): void
    {
        $admin = $this->actingAsBranchAdmin($this->defaultBranch);
        $product = $this->product(['stock_quantity' => 10]);

        $this->postJson("/api/v1/products/{$product->uuid}/stock", ['type' => 'restock', 'change' => 40, 'note' => 'Supplier delivery'])
            ->assertOk()->assertJsonPath('data.stock_quantity', 50);
        $this->postJson("/api/v1/products/{$product->uuid}/stock", ['type' => 'adjustment', 'change' => -8, 'note' => 'Broken box'])
            ->assertOk()->assertJsonPath('data.stock_quantity', 42);

        $this->postJson("/api/v1/products/{$product->uuid}/stock", ['type' => 'adjustment', 'change' => -43])->assertStatus(422)->assertJsonValidationErrors('change');
        $this->postJson("/api/v1/products/{$product->uuid}/stock", ['type' => 'restock', 'change' => -1])->assertStatus(422)->assertJsonValidationErrors('change');
        $this->postJson("/api/v1/products/{$product->uuid}/stock", ['type' => 'adjustment', 'change' => 0])->assertStatus(422)->assertJsonValidationErrors('change');
        $this->postJson("/api/v1/products/{$product->uuid}/stock", ['type' => 'sale', 'change' => -1])->assertStatus(422)->assertJsonValidationErrors('type');
        $this->assertSame(42, $product->fresh()->stock_quantity);

        $history = $this->getJson("/api/v1/products/{$product->uuid}/movements")->assertOk()->json('data');
        $this->assertSame(
            [['adjustment', -8, 42, $admin->name, 'Broken box'], ['restock', 40, 50, $admin->name, 'Supplier delivery']],
            array_map(fn (array $row) => [$row['type'], $row['quantity_change'], $row['balance_after'], $row['by'], $row['note']], $history),
            'newest first, each with who made it',
        );
    }

    public function test_stock_cannot_be_adjusted_on_a_product_that_is_not_counted(): void
    {
        $this->actingAsBranchAdmin($this->defaultBranch);
        $product = $this->product()->fill(['track_stock' => false, 'stock_quantity' => 0]);
        $product->save();

        $this->postJson("/api/v1/products/{$product->uuid}/stock", ['type' => 'restock', 'change' => 5])->assertStatus(422)->assertJsonValidationErrors('change');
    }

    public function test_the_list_filters_products_that_are_running_out_or_gone(): void
    {
        $this->actingAsBranchAdmin($this->defaultBranch);
        $this->product(['name' => 'Plenty', 'stock_quantity' => 50]);
        $this->product(['name' => 'Low', 'stock_quantity' => 3]);
        $this->product(['name' => 'Low by own limit', 'stock_quantity' => 12, 'low_stock_threshold' => 15]);
        $this->product(['name' => 'Gone', 'stock_quantity' => 0]);
        $this->product(['name' => 'Not counted', 'track_stock' => false, 'stock_quantity' => 0]);

        $names = fn (string $filter) => collect($this->getJson("/api/v1/products?filter[stock]={$filter}")->assertOk()->json('data'))->pluck('name')->sort()->values()->all();

        $this->assertSame(['Low', 'Low by own limit'], $names('low'));
        $this->assertSame(['Gone'], $names('out'));
        $this->assertSame(['Gone', 'Low', 'Low by own limit', 'Not counted', 'Plenty'], collect($this->getJson('/api/v1/products')->json('data'))->pluck('name')->sort()->values()->all());

        $row = collect($this->getJson('/api/v1/products?search=Low by')->json('data'))->first();
        $this->assertTrue($row['is_low_stock']);
        $this->assertSame(15, $row['low_stock_at']);
    }

    public function test_the_till_sells_only_this_branchs_active_products_and_cannot_manage_them(): void
    {
        $city = Branch::factory()->create(['code' => 'CITY']);
        $this->product(['name' => 'On sale', 'price' => 50, 'stock_quantity' => 7]);
        $this->product(['name' => 'Paused', 'is_active' => false]);
        $this->product(['name' => 'Removed'])->delete();
        $this->product(['name' => 'Other branch'], $city);
        $this->product(['name' => 'Not counted', 'track_stock' => false, 'stock_quantity' => 0]);

        $till = $this->actingAsPosUser($this->defaultBranch);

        $rows = $this->getJson('/api/v1/pos/products')->assertOk()->json('data');
        $this->assertSame(['Not counted', 'On sale'], array_column($rows, 'name'));
        $this->assertSame([null, 7], array_column($rows, 'stock_quantity'), 'a product that is not counted shows no number');
        $this->assertArrayNotHasKey('branch', $rows[0]);

        $this->getJson('/api/v1/products')->assertForbidden();
        $this->postJson('/api/v1/products', $this->payload())->assertForbidden();
        $this->assertNotNull($till);
    }

    public function test_deleting_a_product_takes_it_off_sale_but_keeps_its_history(): void
    {
        $this->actingAsBranchAdmin($this->defaultBranch);
        $product = $this->product(['stock_quantity' => 5]);
        $this->postJson("/api/v1/products/{$product->uuid}/stock", ['type' => 'restock', 'change' => 1])->assertOk();

        $this->deleteJson("/api/v1/products/{$product->uuid}")->assertOk();

        $this->assertSoftDeleted($product);
        $this->getJson("/api/v1/products/{$product->uuid}")->assertNotFound();
        $this->assertSame(1, ProductStockMovement::query()->where('product_id', $product->id)->count());
    }

    public function test_a_branch_with_products_cannot_be_deleted_in_the_admin(): void
    {
        $city = Branch::factory()->create(['code' => 'CITY']);
        $this->product([], $city);
        $this->actingAsSuperAdmin();

        $this->deleteJson("/api/v1/branches/{$city->uuid}")->assertStatus(422)->assertJsonValidationErrors('branch');
        $this->assertNull($city->fresh()->deleted_at);
    }
}
