<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\Booking;
use App\Models\Category;
use App\Models\Invoice;
use App\Models\InvoiceItem;
use App\Models\Service;
use App\Models\Staff;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\TestCase;

/**
 * Prices at the till: every price is the menu's, except items in the one
 * category the Super Admin opens for pricing at the till. And a bill is
 * menu items only — nothing can be typed in by hand.
 */
class PosPricingTest extends TestCase
{
    use RefreshDatabase;

    private Service $locked;

    private Service $open;

    private Service $deal;

    protected function setUp(): void
    {
        parent::setUp();

        Category::query()->create(['name' => 'Gel Color & Designs', 'slug' => 'gel', 'status' => 'published']);
        Category::query()->create(['name' => 'Custom Nail Art', 'slug' => 'art', 'status' => 'published', 'pos_price_editable' => true]);

        $this->locked = Service::factory()->create(['name' => 'Gel Manicure', 'category' => 'Gel Color & Designs', 'price' => 3000, 'discount_price' => null]);
        $this->open = Service::factory()->create(['name' => 'Freehand Art', 'category' => 'Custom Nail Art', 'price' => 1500, 'discount_price' => null]);
        $this->deal = Service::factory()->create(['name' => 'Bridal Package', 'category' => Service::DEALS_CATEGORY, 'price' => 20000, 'discount_price' => null]);
    }

    private function checkout(array $payload)
    {
        return $this->postJson('/api/v1/pos/checkout', $this->posSale(['payment_method' => 'cash', 'idempotency_key' => (string) Str::uuid(), ...$payload]));
    }

    public function test_an_open_price_item_is_charged_the_tills_price_and_the_menu_price_is_kept_beside_it(): void
    {
        $this->actingAsPosUser();

        $invoice = $this->checkout(['service_uuids' => [$this->locked->uuid, $this->open->uuid], 'service_prices' => [null, 2750]])
            ->assertCreated()
            ->assertJsonPath('data.invoice.subtotal', 5750)
            ->assertJsonPath('data.invoice.total', 5750)
            ->assertJsonPath('data.invoice.items.1.unit_price', 2750)
            ->assertJsonPath('data.invoice.items.1.list_price', 1500)
            ->assertJsonPath('data.invoice.items.0.list_price', 3000)
            ->json('data.invoice');

        // The sale changed nothing on the menu, and the booking carries the charged price.
        $this->assertSame(1500.0, (float) $this->open->fresh()->price);
        $this->assertSame(2750.0, (float) Booking::query()->where('service_id', $this->open->id)->value('price'));

        // A later menu change never rewrites the bill.
        $this->open->update(['price' => 1800]);
        $this->actingAsBranchAdmin();
        $this->getJson("/api/v1/invoices/{$invoice['uuid']}")
            ->assertJsonPath('data.items.1.unit_price', 2750)
            ->assertJsonPath('data.items.1.list_price', 1500);
    }

    public function test_a_locked_items_price_cannot_be_changed_by_the_till_or_by_a_crafted_request(): void
    {
        $this->actingAsPosUser();

        $this->checkout(['service_uuids' => [$this->open->uuid, $this->locked->uuid], 'service_prices' => [null, 1]])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['service_prices.1' => 'The price of "Gel Manicure" is fixed at PKR 3,000.00. Only items in the open-price category can be priced at the till.']);

        $this->assertSame(0, Invoice::query()->count());
        $this->assertSame(0, Booking::query()->count());

        // Sending the menu price itself is harmless.
        $this->checkout(['service_uuids' => [$this->locked->uuid], 'service_prices' => [3000]])->assertCreated()->assertJsonPath('data.invoice.total', 3000);
    }

    public function test_a_deal_is_always_locked_even_when_its_name_matches_the_open_category(): void
    {
        $this->actingAsPosUser();

        $this->checkout(['service_uuids' => [$this->deal->uuid], 'service_prices' => [15000]])
            ->assertStatus(422)->assertJsonValidationErrors('service_prices.0');
        $this->assertFalse($this->deal->fresh()->isPosPriceEditable());
    }

    public function test_impossible_prices_are_refused(): void
    {
        $this->actingAsPosUser();

        foreach ([0, -100, 'abc', '1e400', 'NAN', 100000000] as $price) {
            $this->checkout(['service_uuids' => [$this->open->uuid], 'service_prices' => [$price]])
                ->assertStatus(422)->assertJsonValidationErrors('service_prices.0');
        }
        $this->assertSame(0, Invoice::query()->count());
    }

    public function test_an_appointment_checkout_follows_the_same_price_rule(): void
    {
        $staff = Staff::factory()->create(['branch_id' => $this->defaultBranch->id]);
        $lockedVisit = Booking::factory()->create(['staff_id' => $staff->id, 'service_id' => $this->locked->id, 'price' => 3000, 'status' => 'approved']);
        $openVisit = Booking::factory()->create(['staff_id' => $staff->id, 'service_id' => $this->open->id, 'price' => 1500, 'status' => 'approved']);
        $this->actingAsPosUser();

        $this->postJson("/api/v1/pos/appointments/{$lockedVisit->uuid}/checkout", ['price' => 2000])
            ->assertStatus(422)->assertJsonValidationErrors('price');
        $this->assertSame('approved', $lockedVisit->fresh()->status->value);

        $this->postJson("/api/v1/pos/appointments/{$openVisit->uuid}/checkout", ['price' => 2200])
            ->assertCreated()
            ->assertJsonPath('data.invoice.total', 2200)
            ->assertJsonPath('data.invoice.items.0.list_price', 1500);
    }

    public function test_items_cannot_be_added_by_hand_at_the_till(): void
    {
        $staff = Staff::factory()->create(['branch_id' => $this->defaultBranch->id]);
        $booking = Booking::factory()->create(['staff_id' => $staff->id, 'price' => 3000, 'status' => 'approved']);
        $this->actingAsPosUser();
        $handTyped = [['description' => 'Cuticle oil', 'unit_price' => 1]];

        $this->checkout(['service_uuids' => [$this->locked->uuid], 'custom_items' => $handTyped])
            ->assertStatus(422)->assertJsonValidationErrors('custom_items');
        // Not even as a bill with no menu items at all.
        $this->postJson('/api/v1/pos/checkout', $this->posSale(['custom_items' => $handTyped]))
            ->assertStatus(422)->assertJsonValidationErrors(['custom_items', 'service_uuids']);
        $this->postJson("/api/v1/pos/appointments/{$booking->uuid}/checkout", ['custom_items' => $handTyped])
            ->assertStatus(422)->assertJsonValidationErrors('custom_items');

        $this->assertSame(0, Invoice::query()->count());
        $this->assertSame(0, InvoiceItem::query()->count());
    }

    public function test_the_till_menu_says_which_items_are_open_priced(): void
    {
        $menu = collect($this->getJson('/api/v1/public/services?branch='.$this->defaultBranch->uuid)->assertOk()->json('data'))->keyBy('name');

        $this->assertFalse($menu['Gel Manicure']['pos_price_editable']);
        $this->assertTrue($menu['Freehand Art']['pos_price_editable']);
        $this->assertFalse($menu['Bridal Package']['pos_price_editable']);
    }

    public function test_only_one_category_is_open_priced_and_only_the_super_admin_chooses_it(): void
    {
        $gel = Category::query()->where('name', 'Gel Color & Designs')->firstOrFail();
        $art = Category::query()->where('name', 'Custom Nail Art')->firstOrFail();

        $this->actingAsBranchAdmin();
        $this->putJson("/api/v1/categories/{$gel->uuid}", ['name' => $gel->name, 'status' => 'published', 'pos_price_editable' => '1'])->assertForbidden();
        $this->actingAsPosUser();
        $this->putJson("/api/v1/categories/{$gel->uuid}", ['name' => $gel->name, 'status' => 'published', 'pos_price_editable' => '1'])->assertForbidden();

        $this->actingAsSuperAdmin();
        $this->putJson("/api/v1/categories/{$gel->uuid}", ['name' => $gel->name, 'status' => 'published', 'pos_price_editable' => '1'])
            ->assertOk()->assertJsonPath('data.pos_price_editable', true);

        $this->assertFalse($art->fresh()->pos_price_editable, 'opening one category closes the other');
        $this->assertTrue($this->locked->fresh()->isPosPriceEditable());
        $this->assertFalse($this->open->fresh()->isPosPriceEditable());

        // The till's (cached) menu follows straight away.
        $menu = collect($this->getJson('/api/v1/public/services?branch='.$this->defaultBranch->uuid)->json('data'))->keyBy('name');
        $this->assertTrue($menu['Gel Manicure']['pos_price_editable']);
        $this->assertFalse($menu['Freehand Art']['pos_price_editable']);
    }

    public function test_a_branch_price_is_the_locked_price_at_that_branch(): void
    {
        $this->actingAsBranchAdmin();
        $this->putJson("/api/v1/services/{$this->locked->uuid}/branch-settings", ['price' => 3400])->assertOk();

        $this->actingAsPosUser();
        $this->checkout(['service_uuids' => [$this->locked->uuid], 'service_prices' => [3000]])
            ->assertStatus(422)->assertJsonValidationErrors('service_prices.0');
        $this->checkout(['service_uuids' => [$this->locked->uuid]])
            ->assertCreated()->assertJsonPath('data.invoice.total', 3400)->assertJsonPath('data.invoice.items.0.list_price', 3400);
    }

    /** QA 2026-12-04: the API sold a draft service, and one priced on request at Rs 0 (then failed with a 500). */
    public function test_only_what_is_on_the_menu_is_sold_and_never_at_no_price(): void
    {
        $this->actingAsPosUser();
        $draft = Service::factory()->create(['name' => 'Eyebrow Threading', 'category' => 'Gel Color & Designs', 'price' => 500, 'status' => 'draft']);
        $onRequest = Service::factory()->create(['name' => 'Step Cutting', 'category' => 'Gel Color & Designs', 'price' => 0, 'price_type' => 'on_request']);

        $this->checkout(['service_uuids' => [$draft->uuid]])->assertStatus(422)->assertJsonValidationErrors('service_uuids.0');
        $this->checkout(['service_uuids' => [$onRequest->uuid]])->assertStatus(422)->assertJsonValidationErrors('service_prices.0');
        $this->checkout(['service_uuids' => [$this->locked->uuid, $onRequest->uuid]])->assertStatus(422);
        $this->assertSame(0, Invoice::query()->count());

        // A real sale still goes through.
        $this->checkout(['service_uuids' => [$this->locked->uuid]])->assertCreated();
    }
}
