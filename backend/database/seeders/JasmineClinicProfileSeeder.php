<?php

declare(strict_types=1);

namespace Database\Seeders;

use App\Enums\CategoryStatus;
use App\Enums\ServiceStatus;
use App\Models\Category;
use App\Models\Clinic\Category as ClinicCategory;
use App\Models\Clinic\Setting;
use App\Models\Clinic\Staff;
use App\Models\Clinic\Treatment;
use App\Models\Service;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

/**
 * What the clinic's previous website (jasmineskinclinic.com, read November
 * 2026) said about it: contact details, opening hours, social profiles, its
 * story, its doctor, and descriptions for its treatment groups. Plus the
 * studio services that site listed but the price lists did not, kept as
 * drafts until the owner prices them.
 *
 * Fills only what is empty and adds only what is missing, so anything the
 * owner has already written in the admin panel stays as it is.
 *
 *   php artisan db:seed --class=JasmineClinicProfileSeeder --force
 */
class JasmineClinicProfileSeeder extends Seeder
{
    private const string OLD_SITE = 'https://jasmineskinclinic.com';

    public function run(): void
    {
        $this->clinicSettings();
        $this->doctor();
        $this->descriptions();
        $this->studioDrafts();
    }

    private function clinicSettings(): void
    {
        $settings = Setting::current();
        $hours = collect(['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'])
            // "Open 7 Days · 9 AM to 9 PM", on every page of the old site.
            ->mapWithKeys(fn (string $day) => [$day => ['closed' => false, 'open' => '09:00', 'close' => '21:00']])->all();

        $fill = [
            'email' => 'jasmineskinclinic01@gmail.com',
            // The old site's booking number (its "Book" buttons open this WhatsApp chat).
            'whatsapp' => '0311 2222506',
            'address' => 'Main Okara Road, Paracha Basti, Near MI City',
            'city' => 'Depalpur',
            'business_hours' => $hours,
            'about' => implode("\n\n", [
                'Jasmine Skin Clinic was founded by Dr. Waleed Aslam, a dermatologist, in honour of his mother. It brings dermatology and modern aesthetics together with care that is planned for each person.',
                'Our vision is to be a trusted destination for advanced dermatology and aesthetic care, where every treatment is safe, ethical and based on evidence. Our mission is to offer personalised skin and hair solutions through modern technology, clinical expertise and compassionate care.',
                'The clinic in Depalpur is fully equipped, with HydraFacial, CO2 fractional and Pico lasers, PRP and exosome therapy, Botox, dermal fillers, electrolysis and electrocautery.',
            ]),
            'social_links' => [
                'facebook' => 'https://www.facebook.com/jasmineskinclinics',
                'instagram' => 'https://www.instagram.com/jasmineskinclinic',
                'tiktok' => 'https://www.tiktok.com/@jasmineskinclinic',
            ],
        ];
        foreach ($fill as $key => $value) {
            if (blank($settings->{$key})) {
                $settings->{$key} = $value;
            }
        }
        $settings->save();
        $this->command?->info('Clinic settings: contact, hours, story and social profiles');
    }

    private function doctor(): void
    {
        if (Staff::query()->whereRaw('LOWER(name) LIKE ?', ['%waleed aslam%'])->exists()) {
            return;
        }
        Staff::query()->create([
            'name' => 'Dr. Waleed Aslam',
            'kind' => 'doctor',
            'title' => 'Dermatologist · Skin & Hair Specialist',
            'bio' => 'A qualified dermatologist offering evidence-based skin, hair and aesthetic treatments, with current dermatology technology for safe, personalised results. MBBS (Sharif Medical & Dental College, Lahore), MCPS Dermatology (CMH Okara Cantt), PGD Dermatology (Islamabad).',
            'show_on_website' => true,
            'status' => 'active',
            'display_order' => 1,
            'image_path' => $this->download('/cdn/shop/files/20260304_150214_jpg.jpg?width=1200', 'clinic/staff'),
        ]);
        $this->command?->info('Clinic doctor: Dr. Waleed Aslam');
    }

    private function descriptions(): void
    {
        $clinic = [
            'Skin & Aesthetic Treatments' => 'Treatments for acne, pigmentation, texture and rejuvenation, planned with the dermatologist.',
            'Laser Hair Removal' => 'Soprano Diode laser hair removal for smoother-looking skin, session by session.',
            'Laser Treatments' => 'Laser treatments for pigmentation, texture and an even skin tone, chosen for your skin and goals.',
            'Facial Treatments' => 'Facials that cleanse, nourish and restore radiance. Best repeated every four to six weeks.',
            'PRP & Mesotherapy' => "Your own platelet-rich plasma, and exosomes, for skin rejuvenation and hair restoration. Hair results build over several months.",
        ];
        foreach ($clinic as $name => $text) {
            ClinicCategory::query()->where('name', $name)->where(fn ($q) => $q->whereNull('description')->orWhere('description', ''))->update(['description' => $text]);
        }
        Treatment::query()->where('name', 'Zafrani Facial')->whereNull('description')
            ->update(['description' => 'A touch of golden radiance: a deep-cleansing, nourishing facial with saffron, and a relaxing ritual.']);

        $studio = [
            'Waxing' => 'Professional waxing, from quick touch-ups to full body.',
            'Wellness & Massage' => 'Relaxing massage for body and mind; sessions take about 30 to 90 minutes.',
            'Party & Bridal Makeup' => 'Makeup for your occasion and outfit. Party makeup takes about 60 to 90 minutes; please book bridal makeup at least a week ahead.',
            'Nail Extensions' => 'Lightweight length and modern elegance: Gel X, acrylic and polygel nails.',
            'Manicure & Pedicure' => 'Care for hands and feet, finished with polish.',
        ];
        foreach ($studio as $name => $text) {
            Category::query()->where('name', $name)->where(fn ($q) => $q->whereNull('description')->orWhere('description', ''))->update(['description' => $text]);
        }
        $this->command?->info('Descriptions for the clinic and studio categories');
    }

    /** Listed on the old site without prices: drafts, priced on request, until the owner sets their prices and publishes them. */
    private function studioDrafts(): void
    {
        $drafts = [
            ['Threading', ['Plucking', 'Eyebrow Threading', 'Upper Lip Threading', 'Forehead Threading', 'Full Face Threading']],
            ['Hair Treatments', ['Step Cutting', 'U Cut', 'Baby Cut', 'Hair Style', 'Temporary Straightening', 'Curly Hair']],
            ['Manicure & Pedicure', ['Nail Polishing']],
        ];
        foreach ($drafts as [$categoryName, $names]) {
            $category = Category::findByName($categoryName) ?? Category::query()->create([
                // A new category is a draft too, so the website does not list an empty heading.
                'name' => $categoryName, 'slug' => Category::uniqueSlug($categoryName), 'status' => CategoryStatus::Draft,
                'display_order' => Category::nextDisplayOrder(),
            ]);
            foreach ($names as $position => $name) {
                if (Service::query()->whereNull('branch_id')->whereRaw('LOWER(name) = ?', [mb_strtolower($name)])->exists()) {
                    continue;
                }
                $slug = Str::slug($name);
                for ($n = 2; Service::withTrashed()->where('slug', $slug)->exists(); $n++) {
                    $slug = Str::slug($name).'-'.$n;
                }
                Service::query()->create([
                    'name' => $name, 'slug' => $slug, 'category' => $category->name, 'price' => 0, 'price_type' => 'on_request',
                    'price_to_confirm' => true, 'display_order' => 100 + $position, 'status' => ServiceStatus::Draft,
                ]);
            }
        }
        $this->command?->info('Studio drafts from the old site: threading, haircut styles, nail polishing');
    }

    /** A picture from the old site into the public disk, or null if it cannot be fetched or is not an image. */
    private function download(string $path, string $directory): ?string
    {
        try {
            $response = Http::timeout(30)->get(self::OLD_SITE.$path);
            $info = $response->successful() ? @getimagesizefromstring($response->body()) : false;
            if (! $info || ! in_array($info['mime'], ['image/jpeg', 'image/png', 'image/webp'], true)) {
                return null;
            }
            $file = $directory.'/'.Str::uuid().'.'.['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp'][$info['mime']];
            Storage::disk('public')->put($file, $response->body());

            return $file;
        } catch (\Throwable) {
            return null;
        }
    }
}
