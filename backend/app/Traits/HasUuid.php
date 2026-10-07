<?php

declare(strict_types=1);

namespace App\Traits;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Str;

/**
 * Adds a `uuid` column used as the model's public identifier — API routes
 * and resources expose `uuid`, never the auto-increment `id`, so sequential
 * primary keys (and the record-count/growth-rate they leak) never appear
 * in a URL or JSON response. The integer `id` stays the primary/foreign key
 * everywhere internally, which keeps joins and indexes cheap.
 *
 * Add a `$table->uuid('uuid')->unique();` column to the model's migration,
 * then `use HasUuid;` on the model — that's the whole integration.
 */
trait HasUuid
{
    public static function bootHasUuid(): void
    {
        static::creating(function (Model $model): void {
            if (empty($model->{$model->getUuidColumn()})) {
                $model->{$model->getUuidColumn()} = (string) Str::uuid();
            }
        });
    }

    public function getUuidColumn(): string
    {
        return 'uuid';
    }

    public function getRouteKeyName(): string
    {
        return $this->getUuidColumn();
    }
}
