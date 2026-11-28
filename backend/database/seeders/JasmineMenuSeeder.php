<?php

declare(strict_types=1);

namespace Database\Seeders;

use App\Enums\CategoryStatus;
use App\Enums\ServiceStatus;
use App\Models\Category;
use App\Models\Clinic\Category as ClinicCategory;
use App\Models\Clinic\Setting;
use App\Models\Clinic\Treatment;
use App\Models\Service;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * The two price lists the owner supplied (November 2026): the Aesthetic
 * Studio's services and the Skin Clinic's treatments, each into its own menu.
 *
 * Safe to run more than once, and on live data: a category or item that
 * already exists (by name) is left exactly as it is, so prices changed in the
 * admin panel are never overwritten. Nothing is deleted.
 *
 *   php artisan db:seed --class=JasmineMenuSeeder --force
 */
class JasmineMenuSeeder extends Seeder
{
    /** Hair treatments are priced by hair length. */
    private const array HAIR_LENGTHS = [['name' => 'Short Hair', 'price' => 13000], ['name' => 'Medium Hair', 'price' => 16000], ['name' => 'Long Hair', 'price' => 20000]];

    /** [category, description, open price at the till, [[name, price, extra attributes]]] */
    private function studio(): array
    {
        $byLength = ['price_type' => 'options', 'price_options' => self::HAIR_LENGTHS, 'price_note' => 'Price depends on hair length'];
        $hair = array_map(fn (string $name) => [$name, 13000, $byLength], [
            'Keratin', 'Hair Botox', 'Rebonding', 'Extenso', 'Nanoplastia', 'Highlights', 'Lowlights',
            'Hair Wash & Blow', 'Hair Coloring', 'Protein Wash', 'Hair Smoothening', 'Balayage',
        ]);

        return [
            ['Manicure & Pedicure', null, false, [['Manicure', 2500], ['Pedicure', 2500]]],
            ['Waxing', null, false, [
                ['Full Body', 3000], ['Half Arm', 500], ['Full Arm', 1000], ['Half Leg', 1000],
                // The supplied design's figure is hard to read: kept, flagged for the owner to confirm.
                ['Full Leg', 1500, ['price_to_confirm' => true]],
            ]],
            ['Wellness & Massage', null, false, [['Full Body Massage', 5000], ['Head Massage', 1500], ['Foot Massage', 2000], ['Hand Massage', 2000], ['Back Massage', 2000]]],
            ['Nail Extensions', null, false, [['Gel X', 4000], ['Acrylics', 5000], ['Polygel Nails', 2000]]],
            ['Eyelash Extensions', null, false, [['Classic Eyelash', 5000], ['Volume Eyelash', 7000]]],
            ['Party & Bridal Makeup', null, false, [
                ['Party Makeup', 4000], ['Simple Soft Makeup', 4000], ['Mehndi Makeup', 8000],
                ['Barat Makeup', 15000], ['Walima Makeup', 20000], ['Nikkah Makeup', 10000],
            ]],
            // The till may set its own price here: the cashier charges the hair length's.
            ['Hair Treatments', 'Prices depend on hair length: short, medium or long.', true, [...$hair, ['Hair Cut', 2000]]],
        ];
    }

    /** [category, description, [[name, price, extra attributes]]] */
    private function clinic(): array
    {
        return [
            ['Skin & Aesthetic Treatments', null, [
                ['Skin Glowing Drips', 6000, ['price_type' => 'range', 'max_price' => 9000]],
                ['Cautery for Warts & Skin Tags', 2000], ['Botox for Facial Wrinkles', 17000], ['Chemical Peel', 3000],
            ]],
            ['Laser Hair Removal', 'Soprano Diode laser hair removal.', [
                ['Full Face', 3000], ['Chin & Upper Lip', 2000], ['Full Arms', 6000], ['Full Legs', 8000], ['Full Body', 25000],
            ]],
            ['Laser Treatments', null, [
                ['Carbon Laser – Full Face', 3000], ['CO2 Laser', 8000],
                ['Tattoo Removal', 0, ['price_type' => 'on_request', 'price_note' => 'Price varies by size']],
            ]],
            ['Facial Treatments', null, [
                // Rs 3,000 in one price list and Rs 2,000 in the other: flagged for the owner to confirm.
                ['Simple Facial', 3000, ['price_to_confirm' => true]],
                ['Zafrani Facial', 3000], ['Silky Facial', 3000], ['Dermatic Facial', 5000], ['Kashees Facial', 5000],
                ['Gold Facial', 4000], ['Korean Hydra', 5000], ['Skin Polish', 1500],
            ]],
            ['PRP & Mesotherapy', null, [
                ['PRP Face + Exosome Serum + Mesotherapy', 9000],
                ['Under Eyes PDM', 20000, ['price_note' => 'For 2 sessions']],
                ['PRP Hair + Exosomes + PRP Collagen', 9000],
                ['Exosomes for Hair & Face', 25000, ['price_type' => 'range', 'max_price' => 50000]],
            ]],
        ];
    }

    public function run(): void
    {
        DB::transaction(function (): void {
            $this->seedStudio();
            $this->seedClinic();
        });
    }

    private function seedStudio(): void
    {
        $order = (int) Category::query()->max('display_order');
        foreach ($this->studio() as [$categoryName, $description, $openPrice, $services]) {
            $category = Category::findByName($categoryName) ?? Category::query()->create([
                'name' => $categoryName, 'slug' => Category::uniqueSlug($categoryName), 'description' => $description,
                'status' => CategoryStatus::Published, 'pos_price_editable' => $openPrice, 'display_order' => ++$order,
            ]);
            $this->command?->info("Studio · {$category->name}");

            foreach ($services as $position => [$name, $price]) {
                $extra = $services[$position][2] ?? [];
                $exists = Service::query()->whereNull('branch_id')->where('category_id', $category->id)->whereRaw('LOWER(name) = ?', [mb_strtolower($name)])->exists();
                if ($exists) {
                    continue;
                }
                Service::query()->create([
                    'name' => $name, 'slug' => $this->studioSlug($category->name, $name), 'category' => $category->name,
                    'price' => $price, 'display_order' => $position + 1, 'status' => ServiceStatus::Published, ...$extra,
                ]);
            }
        }
    }

    private function seedClinic(): void
    {
        $order = (int) ClinicCategory::query()->max('display_order');
        foreach ($this->clinic() as [$categoryName, $description, $treatments]) {
            $category = ClinicCategory::query()->whereRaw('LOWER(name) = ?', [mb_strtolower($categoryName)])->first()
                ?? ClinicCategory::query()->create(['name' => $categoryName, 'description' => $description, 'status' => 'active', 'display_order' => ++$order]);
            $this->command?->info("Clinic · {$category->name}");

            foreach ($treatments as $position => [$name, $price]) {
                $extra = $treatments[$position][2] ?? [];
                if (Treatment::query()->whereRaw('LOWER(name) = ?', [mb_strtolower($name)])->exists()) {
                    continue;
                }
                Treatment::query()->create([
                    'name' => $name, 'category_id' => $category->id, 'category' => $category->name, 'price' => $price,
                    // The lists give no durations: a half-hour slot until the clinic sets each one.
                    'duration_minutes' => 30, 'display_order' => $position + 1, 'status' => 'active', 'show_on_website' => true, ...$extra,
                ]);
            }
        }

        // The owner wants the website to show these prices (Settings → "Show prices").
        Setting::current()->update(['show_prices' => true]);
    }

    /** A free slug, distinct per category: "Full Body" waxing and massage must not collide. */
    private function studioSlug(string $category, string $name): string
    {
        $base = Str::slug(str_replace('&', ' and ', $name)) ?: 'service';
        $slug = $base;
        for ($n = 2; Service::withTrashed()->where('slug', $slug)->exists(); $n++) {
            $slug = $n === 2 ? Str::slug(str_replace('&', ' and ', "{$name} {$category}")) : "{$base}-{$n}";
        }

        return $slug;
    }
}
