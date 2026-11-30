<?php

namespace App\Models;

// use Illuminate\Contracts\Auth\MustVerifyEmail;
use App\Enums\UserRole;
use App\Traits\HasUuid;
use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;

class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasApiTokens, HasFactory, HasUuid, Notifiable;

    /**
     * Mirrors the column defaults in memory, so a freshly created model
     * (before any refresh()) already reports the least-privileged role and
     * an active account instead of nulls.
     *
     * @var array<string, mixed>
     */
    protected $attributes = [
        'role' => 'branch_admin',
        'is_active' => true,
    ];

    /**
     * The attributes that are mass assignable.
     *
     * @var list<string>
     */
    protected $fillable = [
        'name',
        'email',
        'phone',
        'password',
        'role',
        'clinic_role',
        'pos_tab_limit',
        'pos_clinic',
        'branch_id',
        'is_active',
        'last_login_at',
    ];

    /**
     * The attributes that should be hidden for serialization.
     *
     * @var list<string>
     */
    protected $hidden = [
        'id',
        'branch_id',
        'password',
        'remember_token',
    ];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'last_login_at' => 'datetime',
            'password' => 'hashed',
            'role' => UserRole::class,
            'pos_tab_limit' => 'integer',
            'pos_clinic' => 'boolean',
            'is_active' => 'boolean',
        ];
    }

    public function branch(): BelongsTo
    {
        return $this->belongsTo(Branch::class)->withTrashed();
    }

    public function isSuperAdmin(): bool
    {
        return $this->role === UserRole::SuperAdmin;
    }

    public function isBranchAdmin(): bool
    {
        return $this->role === UserRole::BranchAdmin;
    }

    public function isPosUser(): bool
    {
        return $this->role === UserRole::PosUser;
    }

    /** Branch Admin or POS login — pinned to one branch. */
    public function isBranchBound(): bool
    {
        return $this->role instanceof UserRole && $this->role->isBranchBound();
    }

    /**
     * Whether this account may operate at all right now: deactivated
     * accounts are out, and a branch account (Branch Admin or POS login)
     * additionally needs a branch that exists and is active — one whose
     * branch was switched off has nothing it's allowed to touch.
     */
    public function canOperate(): bool
    {
        if (! $this->is_active) {
            return false;
        }

        if ($this->isBranchBound()) {
            return $this->branch !== null && $this->branch->isActive();
        }

        return true;
    }
}
