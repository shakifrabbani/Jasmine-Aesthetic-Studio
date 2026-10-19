<?php

declare(strict_types=1);

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** A counter session's permanent audit trail — rows are only ever added. */
class CashSessionEvent extends Model
{
    public const UPDATED_AT = null;

    protected $fillable = ['cash_session_id', 'type', 'user_id', 'data', 'created_at'];

    protected $hidden = ['id', 'cash_session_id', 'user_id'];

    protected function casts(): array
    {
        return ['data' => 'array', 'created_at' => 'datetime'];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
