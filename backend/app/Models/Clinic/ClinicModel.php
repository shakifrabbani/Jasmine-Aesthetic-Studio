<?php

declare(strict_types=1);

namespace App\Models\Clinic;

use App\Models\User;
use App\Services\FileUploadService;
use App\Support\ClinicAccess;
use App\Traits\HasUuid;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

/**
 * A clinic record. Each subclass says what the one generic clinic controller
 * (Clinic\ResourceController) needs to list, validate, save and show it.
 */
abstract class ClinicModel extends Model
{
    use HasUuid, SoftDeletes;

    protected $guarded = ['id', 'uuid'];

    /** The ClinicAccess module that guards it. */
    public const string MODULE = 'dashboard';

    public const string LABEL = 'Record';

    /** Columns the search box looks in. */
    public const array SEARCH = [];

    /** Also search the linked patient's name, phone and file number. */
    public const bool SEARCH_PATIENT = false;

    /** Columns a `?filter[x]=` may match exactly. */
    public const array FILTERS = [];

    /** Column the `?from=` / `?to=` dates apply to. */
    public const ?string DATE = null;

    /** Default order: [column, direction]. */
    public const array SORT = ['created_at', 'desc'];

    /** request field => [column, related class, required]. */
    public const array REFS = [];

    /** Relations loaded and shown as {uuid, name}. */
    public const array LOADS = [];

    /** Other relations loaded with a list, so toApi() doesn't query once per row. */
    public const array WITH = [];

    /** Request fields that aren't columns: the record saves them itself, in saveExtra(). */
    public const array EXTRA = [];

    /** request field => [column, disk, directory]. */
    public const array UPLOADS = [];

    /** Upload fields a new record must have (private uploads always must). */
    public const array REQUIRED_UPLOADS = [];

    /** The list's order is set by hand: POST /clinic/{resource}/reorder. */
    public const bool REORDERABLE = false;

    /** Fields only clinical staff may read or write. */
    public const array CLINICAL_FIELDS = [];

    /** @return array<string, mixed> */
    abstract public static function rules(?self $existing): array;

    /** The request's input, reshaped before validation (e.g. a JSON field from a multipart form). */
    public static function input(array $input): array
    {
        return $input;
    }

    /** What an upload field accepts (besides required or not): a photo, by default. */
    public static function uploadRules(string $field): array
    {
        return ['image', 'mimes:jpg,jpeg,png,webp', 'max:8192'];
    }

    /** Stores an upload and gives its path: a photo is re-encoded to WebP, which also drops the camera's location data. */
    public static function storeUpload(FileUploadService $uploads, string $field, UploadedFile $file, string $directory, string $disk): string
    {
        return $uploads->uploadImage($file, $directory, 1600, 85, $disk);
    }

    /** Last word before saving, inside the transaction: defaults, business rules. */
    public static function prepare(array $data, ?self $existing): array
    {
        return $data;
    }

    /** After the record is saved, still inside the transaction. */
    public function afterSave(bool $created, ?User $user): void {}

    /** Throw a ValidationException to refuse a delete. */
    public function beforeDelete(): void {}

    public function label(): string
    {
        return (string) ($this->name ?? $this->title ?? static::LABEL);
    }

    public function patient(): BelongsTo
    {
        return $this->belongsTo(Patient::class)->withTrashed();
    }

    public function staff(): BelongsTo
    {
        return $this->belongsTo(Staff::class)->withTrashed();
    }

    public function treatment(): BelongsTo
    {
        return $this->belongsTo(Treatment::class)->withTrashed();
    }

    /** @param Builder<static> $query */
    public function scopeMatching(Builder $query, string $term): void
    {
        $like = '%'.addcslashes($term, '%_\\').'%';
        $query->where(function (Builder $q) use ($like): void {
            foreach (static::SEARCH as $column) {
                $q->orWhere($column, 'like', $like);
            }
            if (static::SEARCH_PATIENT) {
                $q->orWhereHas('patient', fn (Builder $p) => $p->where('name', 'like', $like)->orWhere('phone', 'like', $like)->orWhere('mrn', 'like', $like));
            }
        });
    }

    /** @return array<string, mixed> */
    public function toApi(?User $user): array
    {
        $data = $this->attributesToArray();
        foreach (array_keys($data) as $key) {
            if ($key === 'id' || str_ends_with($key, '_id') || in_array($key, ['created_by', 'received_by', 'deleted_at', 'phone_key', 'idempotency_key'], true)) {
                unset($data[$key]);
            }
        }

        foreach (static::UPLOADS as [$column, $disk]) {
            unset($data[$column]);
            // Private files have no URL; they are streamed by their own endpoint.
            if ($disk === 'public') {
                $data['image_url'] = $this->{$column} ? Storage::disk('public')->url($this->{$column}) : null;
            }
        }

        foreach (static::LOADS as $relation) {
            /** @var ?ClinicModel $related */
            $related = $this->{$relation};
            $data[Str::snake($relation)] = $related ? ['uuid' => $related->uuid, 'name' => $related->label()] + $related->summary() : null;
        }

        if (static::CLINICAL_FIELDS !== [] && ! ClinicAccess::seesClinical($user)) {
            $data = array_diff_key($data, array_flip(static::CLINICAL_FIELDS));
        }

        return $data;
    }

    /**
     * Saves the EXTRA fields the request sent (only those it sent), after the
     * record itself, in the same transaction.
     *
     * @param  array<string, mixed>  $extra
     */
    public function saveExtra(array $extra, ?User $user): void {}

    /** Extra fields shown wherever this record appears inside another. */
    public function summary(): array
    {
        return [];
    }
}
