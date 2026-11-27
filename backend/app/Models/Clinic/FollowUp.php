<?php

declare(strict_types=1);

namespace App\Models\Clinic;

use App\Models\User;
use Illuminate\Validation\Rule;

class FollowUp extends ClinicModel
{
    protected $table = 'clinic_follow_ups';

    public const string MODULE = 'follow-ups';

    public const string LABEL = 'Follow-up';

    public const array SEARCH = ['reason'];

    public const bool SEARCH_PATIENT = true;

    public const array FILTERS = ['status'];

    public const ?string DATE = 'due_on';

    public const array SORT = ['due_on', 'asc'];

    public const array REFS = [
        'patient_uuid' => ['patient_id', Patient::class, true],
        'staff_uuid' => ['staff_id', Staff::class, false],
    ];

    public const array LOADS = ['patient', 'staff'];

    protected function casts(): array
    {
        return ['due_on' => 'date:Y-m-d'];
    }

    public static function rules(?ClinicModel $existing): array
    {
        return [
            'due_on' => ['required', 'date'],
            'reason' => ['required', 'string', 'max:255'],
            'status' => ['required', Rule::in(['pending', 'done', 'missed'])],
            'outcome' => ['nullable', 'string', 'max:3000'],
        ];
    }

    public function toApi(?User $user): array
    {
        return parent::toApi($user) + ['is_overdue' => $this->status === 'pending' && $this->due_on->lt(today())];
    }
}
