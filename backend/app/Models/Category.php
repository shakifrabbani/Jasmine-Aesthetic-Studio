<?php

declare(strict_types=1);

namespace App\Models;

use App\Enums\CategoryStatus;
use App\Traits\HasUuid;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Str;

/**
 * A menu category — the one list the till, the website and the admin forms
 * all follow (see the 2026_10_14 link_services_to_categories migration).
 */
class Category extends Model
{
    use HasUuid, SoftDeletes;

    protected $fillable = ['name', 'slug', 'description', 'image_path', 'status', 'pos_price_editable', 'display_order'];

    protected $hidden = ['id'];

    protected function casts(): array
    {
        return ['status' => CategoryStatus::class, 'pos_price_editable' => 'boolean', 'display_order' => 'integer'];
    }

    public function services(): HasMany
    {
        return $this->hasMany(Service::class);
    }

    /** The category a service's category name refers to — case and spacing ignored. */
    public static function findByName(string $name): ?self
    {
        $key = mb_strtolower(preg_replace('/\s+/', ' ', trim($name)));

        /** @var self|null */
        return static::query()->whereRaw('LOWER(TRIM(name)) = ?', [$key])->orderBy('id')->first();
    }

    /** A free slug for $name, counting deleted categories too (the column is unique). */
    public static function uniqueSlug(string $name, ?string $exceptUuid = null): string
    {
        $base = Str::slug(str_replace('&', ' and ', $name)) ?: 'category';
        $slug = $base;

        for ($suffix = 2; static::slugTaken($slug, $exceptUuid); $suffix++) {
            $slug = "{$base}-{$suffix}";
        }

        return $slug;
    }

    private static function slugTaken(string $slug, ?string $exceptUuid): bool
    {
        return static::query()->withTrashed()->where('slug', $slug)
            ->when($exceptUuid, fn (Builder $query) => $query->where('uuid', '!=', $exceptUuid))
            ->exists();
    }

    public static function nextDisplayOrder(): int
    {
        return (int) static::query()->max('display_order') + 1;
    }
}
