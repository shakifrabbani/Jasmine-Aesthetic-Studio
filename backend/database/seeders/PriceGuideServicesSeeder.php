<?php

declare(strict_types=1);

namespace Database\Seeders;

use App\Enums\CategoryStatus;
use App\Enums\ServiceStatus;
use App\Models\Category;
use App\Models\Service;
use App\Services\Interfaces\ServiceCatalogServiceInterface;
use Illuminate\Database\Seeder;
use Illuminate\Support\Str;

/**
 * Imports Jasmine Aesthetic Studio's service menu (manicures, pedicures, gel,
 * extensions, nail art, add-ons) from database/seeders/data/price_guide_services.json
 * — one shared catalogue for every branch, managed afterwards from the admin
 * panel's Services page. Prices are in PKR.
 *
 * Also creates a published Category row per menu category, so the admin
 * panel's category pickers and the public category filters line up with the
 * menu out of the box.
 *
 * Idempotent by (name, gender): re-running skips rows already imported
 * instead of creating duplicates, so it's safe to include in a full
 * db:seed re-run.
 */
class PriceGuideServicesSeeder extends Seeder
{
    public function run(ServiceCatalogServiceInterface $catalog): void
    {
        $path = database_path('seeders/data/price_guide_services.json');
        $items = json_decode(file_get_contents($path), true, flags: JSON_THROW_ON_ERROR);
        $imported = 0;

        foreach (collect($items)->pluck('category')->unique() as $category) {
            Category::query()->firstOrCreate(
                ['slug' => Str::slug($category)],
                ['name' => $category, 'status' => CategoryStatus::Published->value],
            );
        }

        foreach ($items as $item) {
            $exists = Service::withTrashed()
                ->where('name', $item['name'])
                ->where('gender', $item['gender'])
                ->exists();

            if ($exists) {
                continue;
            }

            $catalog->create([
                'name' => $item['name'],
                'category' => $item['category'],
                'gender' => $item['gender'],
                'description' => $item['description'],
                'price' => $item['price'],
                'duration_minutes' => $item['duration_minutes'] ?? 60,
                'is_featured' => $item['is_featured'] ?? false,
                'status' => ServiceStatus::Published->value,
            ], null, null);

            $imported++;
        }

        $this->command?->info("Service menu imported: {$imported} (of ".count($items).' total).');
    }
}
