<?php

declare(strict_types=1);

namespace Database\Factories;

use App\Models\Media;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/** @extends Factory<Media> */
class MediaFactory extends Factory
{
    protected $model = Media::class;

    public function definition(): array
    {
        $extension = $this->faker->randomElement(['jpg', 'png', 'webp']);
        $name = ucfirst($this->faker->words(2, true));

        return [
            'folder_id' => null,
            'name' => $name,
            'original_filename' => Str::slug($name).'.'.$extension,
            'path' => 'media-library/'.Str::uuid()->toString().'.'.$extension,
            'disk' => 'public',
            'mime_type' => "image/{$extension}",
            'extension' => $extension,
            'size' => $this->faker->numberBetween(20_000, 2_000_000),
            'width' => $this->faker->randomElement([800, 1200, 1920]),
            'height' => $this->faker->randomElement([600, 900, 1080]),
            'uploaded_by' => null,
        ];
    }
}
