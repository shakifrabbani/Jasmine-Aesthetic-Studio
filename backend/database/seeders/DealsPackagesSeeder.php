<?php

declare(strict_types=1);

namespace Database\Seeders;

use App\Enums\ServiceStatus;
use App\Models\Service;
use App\Services\Interfaces\ServiceCatalogServiceInterface;
use Illuminate\Database\Seeder;

/**
 * Jasmine Aesthetic Studio's "Deals & Packages" — bundled visits stored as real
 * Service rows (category "Deals & Packages", gender null) so a deal is a
 * first-class bookable/sellable item: it goes through the same ?service=<uuid>
 * pre-select on the website and the same checkout on every branch's POS as
 * any other service, and is managed from the admin Services page.
 *
 * Idempotent by (name, category): safe to include in a full db:seed re-run.
 */
class DealsPackagesSeeder extends Seeder
{
    private const string CATEGORY = 'Deals & Packages';

    private const array DEALS = [
        [
            'name' => 'Classic Mani-Pedi Combo',
            'description' => 'Our Classic Manicure and Classic Pedicure together in one relaxing visit — soak, shape, cuticle care, massage and polish for hands and feet.',
            'price' => 3500,
            'duration_minutes' => 90,
        ],
        [
            'name' => 'Gel Mani-Pedi Combo',
            'description' => 'Gel Manicure plus Gel Pedicure — full cuticle and heel care finished in long-wear, chip-resistant gel colour on hands and feet.',
            'price' => 6900,
            'duration_minutes' => 120,
        ],
        [
            'name' => 'Bridal Nail Package',
            'description' => 'Everything for the big day: a Spa Manicure and Spa Pedicure, your choice of extensions and custom bridal nail art made to match your outfit.',
            'price' => 15000,
            'duration_minutes' => 180,
        ],
        [
            'name' => "Girls' Day Out (for 2)",
            'description' => 'Bring your bestie — two Classic Mani-Pedis side by side, with a 15-minute hand massage each.',
            'price' => 7500,
            'duration_minutes' => 120,
        ],
    ];

    public function run(ServiceCatalogServiceInterface $catalog): void
    {
        $imported = 0;

        foreach (self::DEALS as $deal) {
            $exists = Service::withTrashed()
                ->where('name', $deal['name'])
                ->where('category', self::CATEGORY)
                ->exists();

            if ($exists) {
                continue;
            }

            $catalog->create([
                'name' => $deal['name'],
                'category' => self::CATEGORY,
                'gender' => null,
                'description' => $deal['description'],
                'price' => $deal['price'],
                'duration_minutes' => $deal['duration_minutes'],
                'is_featured' => false,
                'status' => ServiceStatus::Published->value,
            ], null, null);

            $imported++;
        }

        $this->command?->info("Deals & packages imported: {$imported} (of ".count(self::DEALS).' total).');
    }
}
