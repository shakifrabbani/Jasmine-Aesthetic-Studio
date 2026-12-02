<?php

declare(strict_types=1);

namespace App\Models\Clinic;

use App\Models\User;
use App\Services\FileUploadService;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

/**
 * A photo or a video in the clinic website's gallery. Managed by the clinic
 * admin (Website module). Photos are re-encoded to WebP; videos are kept as
 * uploaded (the server cannot transcode), up to MAX_VIDEO_KB.
 */
class GalleryItem extends ClinicModel
{
    protected $table = 'clinic_gallery_items';

    public const string MODULE = 'website';

    public const string LABEL = 'Gallery item';

    public const array SEARCH = ['title'];

    public const array FILTERS = ['kind'];

    public const array SORT = ['display_order', 'asc'];

    public const array UPLOADS = [
        'media' => ['media_path', 'public', 'clinic/gallery'],
        'poster' => ['poster_path', 'public', 'clinic/gallery/posters'],
    ];

    public const array REQUIRED_UPLOADS = ['media'];

    public const bool REORDERABLE = true;

    /** 100 MB: a few minutes of phone video. The server takes uploads up to 256 MB in 5 minutes. */
    public const int MAX_VIDEO_KB = 102400;

    public const array VIDEO_TYPES = ['video/mp4', 'video/webm', 'video/quicktime'];

    protected function casts(): array
    {
        return ['show_on_website' => 'boolean', 'display_order' => 'integer'];
    }

    public static function rules(?ClinicModel $existing): array
    {
        return [
            'title' => ['nullable', 'string', 'max:160'],
            'show_on_website' => ['boolean'],
            'display_order' => ['nullable', 'integer', 'min:0', 'max:9999'],
        ];
    }

    public static function uploadRules(string $field): array
    {
        return $field === 'media'
            ? ['file', 'mimetypes:image/jpeg,image/png,image/webp,'.implode(',', self::VIDEO_TYPES), 'max:'.self::MAX_VIDEO_KB]
            : parent::uploadRules($field);
    }

    public static function storeUpload(FileUploadService $uploads, string $field, UploadedFile $file, string $directory, string $disk): string
    {
        if ($field === 'media' && in_array($file->getMimeType(), self::VIDEO_TYPES, true)) {
            // Kept as it is, named for what it is (mp4, webm, mov).
            return $uploads->uploadFile($file, $directory, $disk);
        }

        return $uploads->uploadImage($file, $directory, $field === 'media' ? 1920 : 1280, 85, $disk);
    }

    public static function prepare(array $data, ?ClinicModel $existing): array
    {
        $media = $data['media_path'] ?? $existing?->media_path;
        $data['kind'] = in_array(strtolower(pathinfo((string) $media, PATHINFO_EXTENSION)), ['mp4', 'webm', 'mov', 'qt'], true) ? 'video' : 'photo';
        if ($data['kind'] === 'photo' && isset($data['media_path'])) {
            // A photo needs no still of its own.
            $data['poster_path'] = null;
        }
        // A new item goes to the end of the list.
        $data['display_order'] = (int) ($data['display_order'] ?? $existing?->display_order ?? ((int) self::query()->max('display_order') + 1));

        return $data;
    }

    public function label(): string
    {
        return (string) ($this->title ?: ($this->kind === 'video' ? 'Video' : 'Photo'));
    }

    public function toApi(?User $user): array
    {
        $url = fn (?string $path) => $path ? Storage::disk('public')->url($path) : null;

        return [
            ...$this->only(['uuid', 'kind', 'title', 'show_on_website', 'display_order', 'created_at', 'updated_at']),
            'media_url' => $url($this->media_path),
            'poster_url' => $url($this->poster_path),
        ];
    }
}
