<?php

declare(strict_types=1);

namespace App\Models\Clinic;

use App\Models\User;
use Closure;
use Illuminate\Validation\Rule;

class YouTubeShort extends ClinicModel
{
    protected $table = 'clinic_youtube_shorts';

    public const string MODULE = 'website';

    public const string LABEL = 'YouTube Short';

    public const array SEARCH = ['title'];

    public const array FILTERS = ['show_on_website'];

    public const array SORT = ['display_order', 'asc'];

    public const bool REORDERABLE = true;

    protected function casts(): array
    {
        return ['show_on_website' => 'boolean', 'display_order' => 'integer'];
    }

    /** Extract only a YouTube video ID; never use supplied URLs as iframe sources. */
    public static function videoId(mixed $url): ?string
    {
        if (! is_string($url) || ! filter_var($url, FILTER_VALIDATE_URL)) {
            return null;
        }
        $parts = parse_url($url);
        if (! in_array(strtolower($parts['scheme'] ?? ''), ['https', 'http'], true)
            || isset($parts['user']) || isset($parts['pass']) || isset($parts['port'])) {
            return null;
        }
        $host = strtolower($parts['host'] ?? '');
        $path = $parts['path'] ?? '';
        $id = null;
        if ($host === 'youtu.be' && preg_match('~^/([A-Za-z0-9_-]{11})/?$~D', $path, $match)) {
            $id = $match[1];
        } elseif (in_array($host, ['youtube.com', 'www.youtube.com', 'm.youtube.com'], true)) {
            if (preg_match('~^/(?:shorts|embed)/([A-Za-z0-9_-]{11})/?$~D', $path, $match)) {
                $id = $match[1];
            } elseif ($path === '/watch') {
                parse_str($parts['query'] ?? '', $query);
                $id = $query['v'] ?? null;
            }
        }

        return is_string($id) && preg_match('/^[A-Za-z0-9_-]{11}$/D', $id) ? $id : null;
    }

    public static function input(array $input): array
    {
        if ($id = self::videoId($input['youtube_url'] ?? null)) {
            $input['youtube_url'] = 'https://www.youtube.com/shorts/'.$id;
        }

        return $input;
    }

    public static function rules(?ClinicModel $existing): array
    {
        return [
            'title' => [$existing ? 'sometimes' : 'required', 'required', 'string', 'max:200'],
            'youtube_url' => [$existing ? 'sometimes' : 'required', 'required', 'string', 'max:500',
                function (string $attribute, mixed $value, Closure $fail): void {
                    if (! self::videoId($value)) {
                        $fail('Paste an individual YouTube Shorts or video link, not a channel or playlist link.');
                    }
                },
                Rule::unique('clinic_youtube_shorts', 'youtube_url')->whereNull('deleted_at')->ignore($existing?->id),
            ],
            'show_on_website' => ['sometimes', 'boolean'],
            'display_order' => ['nullable', 'integer', 'min:0', 'max:9999'],
        ];
    }

    public static function prepare(array $data, ?ClinicModel $existing): array
    {
        if (isset($data['youtube_url'])) {
            $data['video_id'] = self::videoId($data['youtube_url']);
        }
        $data['display_order'] = (int) ($data['display_order'] ?? $existing?->display_order ?? ((int) self::query()->max('display_order') + 1));

        return $data;
    }

    public function toApi(?User $user): array
    {
        return [
            ...$this->only(['uuid', 'title', 'video_id', 'youtube_url', 'show_on_website', 'display_order']),
            'thumbnail_url' => 'https://i.ytimg.com/vi/'.$this->video_id.'/frame0.jpg',
        ];
    }
}
