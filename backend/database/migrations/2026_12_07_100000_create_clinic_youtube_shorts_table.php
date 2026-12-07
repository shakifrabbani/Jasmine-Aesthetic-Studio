<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('clinic_youtube_shorts', function (Blueprint $table): void {
            $table->id();
            $table->uuid('uuid')->unique();
            $table->string('title', 200);
            $table->string('video_id', 11)->index();
            $table->string('youtube_url', 500);
            $table->boolean('show_on_website')->default(true);
            $table->unsignedInteger('display_order')->default(0)->index();
            $table->timestamps();
            $table->softDeletes();
        });

        // Initial snapshot of @JasmineskinclinicDepalpur/shorts, verified 2026-12-07.
        // Runs once: later migrations/deploys never restore videos an admin removed.
        $shorts = [
            ['YqKunLE6ARk', 'Aap Ki Skin Kis Ke Haath Mein Hai? Meet Dr. Waleed Aslam | Jasmine Skin Clinic Dipalpur'],
            ['xdy1Yn7F8Ww', '8 Beauty & Skin Services, 1 Address in Dipalpur | Jasmine Aesthetic Studio & Skin Clinic'],
            ['989LRiMjAnM', 'Aap Ki Skin Pe Kya Lag Raha Hai? Products We Use | Jasmine Aesthetic Studio Dipalpur'],
            ['_wyWc5FOBWA', 'Nail Extensions & Lashes in Dipalpur: Acrylic, Gel-X, Polygel Prices 💅'],
            ['W9n0wxjcnTI', 'Frizzy to Silky Hair: Keratin Treatment & Prices in Dipalpur | Jasmine Aesthetic Studio'],
            ['vERPu5JH5sE', 'Hair Fall? Digital Scalp Analysis + PRP Hair Treatment in Dipalpur | Jasmine Skin Clinic'],
            ['qMCARfT4LDs', 'Korean Hydra Facial in Dipalpur: Glow Before Your Shaadi 💧 | Jasmine Skin Clinic'],
            ['FyaUKcI_-GM', 'POV: Luxury Salon Tour in Dipalpur ✨ | Jasmine Aesthetic Studio'],
            ['Da-1N9YknKk', 'Beauty Salon & Skin Clinic Grand Opening in Dipalpur | Jasmine Aesthetic Studio'],
            ['j-GO3wkraVQ', 'Benefits of a Professional Facial for Glowing Skin | Depalpur'],
            ['eD-oy4Zfj00', 'Frizzy to Silky Hair Transformation 😍 How She Arrived vs How She Left'],
            ['hUKwb3JTwmU', 'HydraFacial in Depalpur ✨ Deep Cleanse & Instant Glow'],
        ];
        foreach ($shorts as $order => [$id, $title]) {
            DB::table('clinic_youtube_shorts')->insert([
                'uuid' => (string) Str::uuid(), 'title' => $title, 'video_id' => $id,
                'youtube_url' => 'https://www.youtube.com/shorts/'.$id,
                'display_order' => $order + 1, 'show_on_website' => true,
                'created_at' => now(), 'updated_at' => now(),
            ]);
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('clinic_youtube_shorts');
    }
};
