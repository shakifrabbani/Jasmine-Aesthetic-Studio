<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\Booking;
use App\Models\Branch;
use App\Models\Coupon;
use App\Models\Customer;
use App\Models\Invoice;
use App\Models\Product;
use App\Models\ProductStockMovement;
use App\Models\Service;
use App\Services\Interfaces\ProductStockServiceInterface;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Illuminate\Testing\TestResponse;
use Illuminate\Validation\ValidationException;
use Tests\TestCase;

/**
 * A bill at the till can hold products next to services and deals — a nail
 * stone at 50 rupees, ten of them, plus a manicure. Products take a quantity,
 * are charged at the branch's price and come off its shelf; a void puts them
 * back. A coupon discounts the services, never the products.
 */
class ProductSaleTest extends TestCase
{
    use RefreshDatabase;

    private function stone(array $attributes = [], ?Branch $branch = null): Product
    {
        return Product::factory()->forBranch($branch ?? $this->defaultBranch)->create(array_merge(['name' => 'Nail Stone', 'price' => 50, 'stock_quantity' => 100], $attributes));
    }

    private function service(int $price = 2000): Service
    {
        return Service::factory()->create(['name' => 'Gel Manicure', 'price' => $price, 'discount_price' => null]);
    }

    /** @param  array<int, array<string, mixed>>  $products */
    private function sell(array $products, array $extra = []): TestResponse
    {
        return $this->postJson('/api/v1/pos/checkout', $this->posSale(['products' => $products, 'payment_method' => 'cash'] + $extra));
    }

    private function stockOf(Product $product): int
    {
        return Product::withoutGlobalScopes()->whereKey($product->id)->value('stock_quantity');
    }

    public function test_one_bill_holds_a_service_and_several_stones(): void
    {
        $this->actingAsPosUser($this->defaultBranch);
        $stone = $this->stone();
        $service = $this->service(2000);

        $response = $this->sell([['uuid' => $stone->uuid, 'quantity' => 10]], ['service_uuids' => [$service->uuid]])
            ->assertCreated()
            ->assertJsonPath('data.invoice.subtotal', 2500)
            ->assertJsonPath('data.invoice.total', 2500)
            ->assertJsonPath('data.invoice.payment_status', 'paid');

        $items = collect($response->json('data.invoice.items'))->keyBy('description');
        $this->assertEquals([1, 2000], [$items['Gel Manicure']['quantity'], $items['Gel Manicure']['unit_price']]);
        $this->assertEquals([10, 50, 500], [$items['Nail Stone']['quantity'], $items['Nail Stone']['unit_price'], $items['Nail Stone']['amount']]);

        $this->assertSame(90, $this->stockOf($stone), 'ten units left the shelf');
        $this->assertSame(1, Booking::query()->where('status', 'completed')->count(), 'only the service is an appointment');

        $movement = ProductStockMovement::query()->where('product_id', $stone->id)->sole();
        $this->assertSame(['sale', -10, 90], [$movement->type->value, $movement->quantity_change, $movement->balance_after]);
        $this->assertSame(Invoice::query()->sole()->id, $movement->invoice_id);
    }

    public function test_a_bill_can_be_products_alone(): void
    {
        $this->actingAsPosUser($this->defaultBranch);
        $stone = $this->stone();
        $polish = $this->stone(['name' => 'Gel Polish', 'price' => 800, 'stock_quantity' => 5]);

        $this->sell([['uuid' => $stone->uuid, 'quantity' => 3], ['uuid' => $polish->uuid, 'quantity' => 2]])
            ->assertCreated()
            ->assertJsonPath('data.invoice.total', 1750)
            ->assertJsonPath('data.bookings', []);

        $this->assertSame(0, Booking::query()->count());
        $this->assertSame([97, 3], [$this->stockOf($stone), $this->stockOf($polish)]);
        $this->assertNull(Invoice::query()->sole()->booking_id);
    }

    public function test_a_bill_needs_something_to_sell(): void
    {
        $this->actingAsPosUser($this->defaultBranch);

        $this->postJson('/api/v1/pos/checkout', $this->posSale(['payment_method' => 'cash']))->assertStatus(422)->assertJsonValidationErrors('service_uuids');
        $this->postJson('/api/v1/pos/checkout', $this->posSale(['products' => [], 'service_uuids' => [], 'payment_method' => 'cash']))->assertStatus(422)->assertJsonValidationErrors('service_uuids');
    }

    public function test_quantities_must_be_whole_and_a_product_appears_once(): void
    {
        $this->actingAsPosUser($this->defaultBranch);
        $stone = $this->stone();

        foreach ([0, -2, 1.5, 'many', 1000] as $bad) {
            $this->sell([['uuid' => $stone->uuid, 'quantity' => $bad]])->assertStatus(422)->assertJsonValidationErrors('products.0.quantity');
        }
        $this->sell([['uuid' => $stone->uuid, 'quantity' => 1], ['uuid' => $stone->uuid, 'quantity' => 2]])->assertStatus(422)->assertJsonValidationErrors('products.0.uuid');

        $this->assertSame(0, Invoice::query()->count());
        $this->assertSame(100, $this->stockOf($stone));
    }

    public function test_the_last_units_cannot_be_oversold_and_a_refused_sale_leaves_nothing_behind(): void
    {
        $this->actingAsPosUser($this->defaultBranch);
        $stone = $this->stone(['stock_quantity' => 3]);
        $service = $this->service();
        $customers = Customer::query()->count();

        $this->sell([['uuid' => $stone->uuid, 'quantity' => 4]], ['service_uuids' => [$service->uuid]])
            ->assertStatus(422)->assertJsonValidationErrors('products.0.quantity');
        $this->sell([['uuid' => $stone->uuid, 'quantity' => 4]])->assertStatus(422);

        $this->assertSame(3, $this->stockOf($stone));
        $this->assertSame([0, 0, $customers], [Invoice::query()->count(), Booking::query()->count(), Customer::query()->count()], 'no bill, appointment or client half-made');

        $this->sell([['uuid' => $stone->uuid, 'quantity' => 3]])->assertCreated();
        $this->assertSame(0, $this->stockOf($stone));

        $this->sell([['uuid' => $stone->uuid, 'quantity' => 1]])->assertStatus(422);
        $this->assertSame(0, $this->stockOf($stone), 'never below zero');
    }

    public function test_the_stock_claim_is_atomic_even_if_the_early_check_was_stale(): void
    {
        // Two tills both see 1 unit; the first sells it. The second's pre-check
        // is simulated stale by calling the ledger directly: the conditional
        // update must refuse, not go negative.
        $this->actingAsPosUser($this->defaultBranch);
        $stone = $this->stone(['stock_quantity' => 1]);
        $this->sell([['uuid' => $stone->uuid, 'quantity' => 1]])->assertCreated();

        $invoice = Invoice::query()->sole();
        $this->expectException(ValidationException::class);
        try {
            app(ProductStockServiceInterface::class)->sell($invoice, [['product' => $stone->fresh(), 'quantity' => 1]], null);
        } finally {
            $this->assertSame(0, $this->stockOf($stone));
        }
    }

    public function test_a_product_that_is_off_sale_or_another_branchs_cannot_be_sold(): void
    {
        $city = Branch::factory()->create(['code' => 'CITY']);
        $this->actingAsPosUser($this->defaultBranch);
        $paused = $this->stone(['is_active' => false]);
        $removed = $this->stone(['name' => 'Gone']);
        $removed->delete();
        $theirs = $this->stone(['name' => 'City stone'], $city);

        $this->sell([['uuid' => $paused->uuid, 'quantity' => 1]])->assertStatus(422)->assertJsonValidationErrors('products.0.uuid');
        $this->sell([['uuid' => $removed->uuid, 'quantity' => 1]])->assertNotFound();
        $this->sell([['uuid' => $theirs->uuid, 'quantity' => 1]])->assertNotFound();

        $this->assertSame(100, $this->stockOf($theirs));
        $this->assertSame(0, Invoice::query()->withoutGlobalScopes()->count());
    }

    public function test_a_product_that_is_not_counted_sells_without_touching_stock(): void
    {
        $this->actingAsPosUser($this->defaultBranch);
        $service = $this->stone(['name' => 'Gift wrap', 'price' => 20])->fill(['track_stock' => false, 'stock_quantity' => 0]);
        $service->save();

        $this->sell([['uuid' => $service->uuid, 'quantity' => 5]])->assertCreated()->assertJsonPath('data.invoice.total', 100);

        $this->assertSame(0, ProductStockMovement::query()->count());
        $this->assertSame(0, $this->stockOf($service));
    }

    public function test_the_price_is_the_branchs_and_a_changed_price_is_caught(): void
    {
        $this->actingAsPosUser($this->defaultBranch);
        $stone = $this->stone(['price' => 50]);

        $this->sell([['uuid' => $stone->uuid, 'quantity' => 2, 'unit_price' => 50]])->assertCreated()->assertJsonPath('data.invoice.total', 100);

        // The admin raised the price after the till loaded its menu.
        $stone->update(['price' => 60]);
        $this->sell([['uuid' => $stone->uuid, 'quantity' => 2, 'unit_price' => 50]])
            ->assertStatus(422)->assertJsonValidationErrors('products.0.unit_price');
        $this->assertSame(98, $this->stockOf($stone), 'the refused sale took nothing');

        $this->sell([['uuid' => $stone->uuid, 'quantity' => 2]])->assertCreated()->assertJsonPath('data.invoice.total', 120);
    }

    public function test_a_coupon_discounts_the_services_not_the_products(): void
    {
        $this->actingAsPosUser($this->defaultBranch);
        $stone = $this->stone(['price' => 500, 'stock_quantity' => 10]);
        $service = $this->service(2000);
        Coupon::factory()->create(['code' => 'HALF', 'discount_type' => 'percentage', 'discount_value' => 50, 'min_amount' => null, 'max_discount' => null]);

        $this->sell([['uuid' => $stone->uuid, 'quantity' => 2]], ['service_uuids' => [$service->uuid], 'coupon_code' => 'HALF'])
            ->assertCreated()
            ->assertJsonPath('data.invoice.subtotal', 3000)
            ->assertJsonPath('data.invoice.discount_amount', 1000)
            ->assertJsonPath('data.invoice.total', 2000);

        $this->assertSame([1000.0], Booking::query()->pluck('price')->map(fn ($p) => (float) $p)->all(), 'the service is booked at its discounted share');
        $this->assertSame(8, $this->stockOf($stone));
    }

    public function test_a_coupon_has_nothing_to_discount_on_a_bill_of_products_alone(): void
    {
        $this->actingAsPosUser($this->defaultBranch);
        $stone = $this->stone();
        Coupon::factory()->create(['code' => 'HALF', 'discount_type' => 'percentage', 'discount_value' => 50, 'min_amount' => null, 'max_discount' => null]);

        $this->sell([['uuid' => $stone->uuid, 'quantity' => 2]], ['coupon_code' => 'HALF'])
            ->assertStatus(422)->assertJsonValidationErrors('coupon_code');

        $this->assertSame(100, $this->stockOf($stone));
        $this->assertSame(0, Invoice::query()->count());
    }

    public function test_repeating_a_sale_with_the_same_key_takes_stock_once(): void
    {
        $this->actingAsPosUser($this->defaultBranch);
        $stone = $this->stone();
        $key = (string) Str::uuid();
        $sale = $this->posSale(['products' => [['uuid' => $stone->uuid, 'quantity' => 4]], 'payment_method' => 'cash', 'idempotency_key' => $key]);

        $first = $this->postJson('/api/v1/pos/checkout', $sale)->assertCreated()->json('data.invoice.invoice_number');
        $again = $this->postJson('/api/v1/pos/checkout', $sale)->assertCreated()->json('data.invoice.invoice_number');

        $this->assertSame($first, $again);
        $this->assertSame(96, $this->stockOf($stone));
        $this->assertSame(1, ProductStockMovement::query()->where('type', 'sale')->count());
    }

    public function test_voiding_a_bill_puts_its_products_back_once(): void
    {
        $admin = $this->actingAsBranchAdmin($this->defaultBranch);
        $stone = $this->stone();
        $service = $this->service();
        $uuid = $this->sell([['uuid' => $stone->uuid, 'quantity' => 6]], ['service_uuids' => [$service->uuid]])->assertCreated()->json('data.invoice.uuid');
        $this->assertSame(94, $this->stockOf($stone));

        $this->postJson("/api/v1/invoices/{$uuid}/void", ['reason' => 'Rung up twice'])->assertOk();
        $this->assertSame(100, $this->stockOf($stone));

        $this->postJson("/api/v1/invoices/{$uuid}/void", ['reason' => 'Again'])->assertStatus(422);
        $this->assertSame(100, $this->stockOf($stone), 'a second void gives nothing back twice');

        $this->assertSame(['sale', 'void'], ProductStockMovement::query()->orderBy('id')->pluck('type')->map(fn ($t) => $t->value)->all());
        $this->assertSame($admin->id, ProductStockMovement::query()->where('type', 'void')->sole()->user_id);
    }

    public function test_a_void_does_not_invent_stock_for_a_product_that_was_not_counted_at_the_time(): void
    {
        $this->actingAsBranchAdmin($this->defaultBranch);
        $stone = $this->stone()->fill(['track_stock' => false, 'stock_quantity' => 0]);
        $stone->save();
        $uuid = $this->sell([['uuid' => $stone->uuid, 'quantity' => 3]])->assertCreated()->json('data.invoice.uuid');

        // Counting is switched on afterwards, with 10 on the shelf.
        $stone->update(['track_stock' => true, 'stock_quantity' => 10]);
        $this->postJson("/api/v1/invoices/{$uuid}/void", ['reason' => 'Oops'])->assertOk();

        $this->assertSame(10, $this->stockOf($stone), 'it never took units off, so it gives none back');
    }

    public function test_an_offline_sale_is_recorded_even_when_the_stock_cannot_cover_it_and_is_flagged(): void
    {
        $this->actingAsPosUser($this->defaultBranch);
        $stone = $this->stone(['stock_quantity' => 2]);

        $this->sell([['uuid' => $stone->uuid, 'quantity' => 5, 'unit_price' => 50]], ['offline_recorded_at' => now()->subMinutes(20)->toDateTimeString()])
            ->assertCreated()
            ->assertJsonPath('data.invoice.total', 250);

        $this->assertSame(-3, $this->stockOf($stone), 'the client already has them — the shortfall is visible, not hidden');
        $reason = Invoice::query()->sole()->review_reason;
        $this->assertStringContainsString('Only 2 of "Nail Stone" were in stock', $reason);
        $this->assertStringContainsString('stock is now -3', $reason);
    }

    public function test_an_offline_sale_keeps_the_price_the_till_charged_and_flags_a_change(): void
    {
        $this->actingAsPosUser($this->defaultBranch);
        $stone = $this->stone(['price' => 50]);
        $stone->update(['price' => 60]);

        $this->sell([['uuid' => $stone->uuid, 'quantity' => 2, 'unit_price' => 50]], ['offline_recorded_at' => now()->subMinutes(5)->toDateTimeString()])
            ->assertCreated()->assertJsonPath('data.invoice.total', 100);

        $this->assertStringContainsString('was charged', Invoice::query()->sole()->review_reason);
    }

    public function test_the_admin_can_edit_a_till_bill_without_disturbing_its_products(): void
    {
        $this->actingAsBranchAdmin($this->defaultBranch);
        $stone = $this->stone();
        $service = $this->service(2000);
        $invoice = $this->sell([['uuid' => $stone->uuid, 'quantity' => 10]], ['service_uuids' => [$service->uuid]])->assertCreated()->json('data.invoice');

        // The form sends the service line it edited, and echoes the product line back marked as such.
        $this->putJson("/api/v1/invoices/{$invoice['uuid']}", [
            'issue_date' => now()->toDateString(),
            'items' => [
                ['service_uuid' => $service->uuid, 'description' => 'Gel Manicure', 'quantity' => 1, 'unit_price' => 2200],
                ['product_uuid' => $stone->uuid, 'description' => 'Nail Stone', 'quantity' => 1, 'unit_price' => 1],
            ],
        ])->assertOk()
            ->assertJsonPath('data.total', 2700)
            ->assertJsonPath('data.items.1.description', 'Nail Stone')
            ->assertJsonPath('data.items.1.quantity', 10)
            ->assertJsonPath('data.items.1.unit_price', 50)
            ->assertJsonPath('data.items.1.product.uuid', $stone->uuid);

        $this->assertSame(90, $this->stockOf($stone), 'editing the bill never moves stock');
        $this->assertSame(2, Invoice::query()->sole()->items()->count());

        // A bill of products only can still be edited (notes, dates) with no editable lines.
        $productsOnly = $this->sell([['uuid' => $stone->uuid, 'quantity' => 2]])->json('data.invoice.uuid');
        $this->putJson("/api/v1/invoices/{$productsOnly}", ['issue_date' => now()->toDateString(), 'notes' => 'Paid in cash', 'items' => []])
            ->assertOk()->assertJsonPath('data.total', 100)->assertJsonPath('data.notes', 'Paid in cash');

        // But a bill cannot be left with no line at all.
        $freeText = $this->postJson('/api/v1/invoices', [
            'customer_uuid' => Customer::query()->firstOrFail()->uuid, 'issue_date' => now()->toDateString(),
            'items' => [['description' => 'Consultation', 'quantity' => 1, 'unit_price' => 300]],
        ])->assertCreated()->json('data.uuid');
        $this->putJson("/api/v1/invoices/{$freeText}", ['issue_date' => now()->toDateString(), 'items' => []])->assertStatus(422)->assertJsonValidationErrors('items');
    }

    public function test_products_cannot_be_added_to_a_bill_raised_in_the_admin(): void
    {
        $this->actingAsBranchAdmin($this->defaultBranch);
        $stone = $this->stone();
        $customer = Customer::factory()->create();

        $this->postJson('/api/v1/invoices', [
            'customer_uuid' => $customer->uuid, 'issue_date' => now()->toDateString(),
            'items' => [['product_uuid' => $stone->uuid, 'description' => 'Nail Stone', 'quantity' => 1, 'unit_price' => 50]],
        ])->assertStatus(422)->assertJsonValidationErrors('items.0.product_uuid');
    }

    public function test_a_bill_that_sold_products_is_voided_not_deleted(): void
    {
        $this->actingAsBranchAdmin($this->defaultBranch);
        $stone = $this->stone();
        // Nothing paid yet (so the plain "payments on it" guard doesn't apply).
        $uuid = $this->sell([['uuid' => $stone->uuid, 'quantity' => 2]], ['amount_paid' => 0, 'payment_method' => null])->assertCreated()->json('data.invoice.uuid');

        // Deleting a bill is the Super Admin's.
        $this->actingAsSuperAdmin();
        $this->deleteJson("/api/v1/invoices/{$uuid}")->assertStatus(422)->assertJsonValidationErrors('invoice');
        $this->assertSame(98, $this->stockOf($stone));

        $this->postJson("/api/v1/invoices/{$uuid}/void", ['reason' => 'Not needed'])->assertOk();
        $this->deleteJson("/api/v1/invoices/{$uuid}")->assertOk();
        $this->assertSame(100, $this->stockOf($stone));
    }
}
