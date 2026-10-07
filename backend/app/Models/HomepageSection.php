<?php

declare(strict_types=1);

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/** A fixed, seeded set of rows keyed by section_key — config, not open-ended content. */
class HomepageSection extends Model
{
    protected $fillable = ['section_key', 'title', 'description', 'button_text', 'item_count', 'display_order', 'is_active'];

    protected function casts(): array
    {
        return [
            'item_count' => 'integer',
            'display_order' => 'integer',
            'is_active' => 'boolean',
        ];
    }
}
