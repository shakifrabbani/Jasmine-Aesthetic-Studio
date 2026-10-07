<?php

declare(strict_types=1);

namespace App\Models;

use App\Enums\FooterLinkGroup;
use App\Traits\HasUuid;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class FooterLink extends Model
{
    use HasFactory, HasUuid, SoftDeletes;

    protected $fillable = ['group', 'label', 'url', 'display_order'];

    protected $hidden = ['id'];

    protected function casts(): array
    {
        return [
            'group' => FooterLinkGroup::class,
            'display_order' => 'integer',
        ];
    }
}
