<?php

declare(strict_types=1);

namespace App\Models\Clinic;

use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class Appointment extends ClinicModel
{
    protected $table = 'clinic_appointments';

    public const string MODULE = 'appointments';

    public const string LABEL = 'Appointment';

    public const array SEARCH = ['notes'];

    public const bool SEARCH_PATIENT = true;

    public const array FILTERS = ['status', 'type', 'source'];

    public const ?string DATE = 'scheduled_at';

    public const array SORT = ['scheduled_at', 'desc'];

    public const array REFS = [
        'patient_uuid' => ['patient_id', Patient::class, true],
        'staff_uuid' => ['staff_id', Staff::class, false],
        'treatment_uuid' => ['treatment_id', Treatment::class, false],
    ];

    public const array LOADS = ['patient', 'staff', 'treatment'];

    public const array STATUSES = ['pending', 'confirmed', 'completed', 'cancelled', 'no_show', 'rescheduled'];

    protected function casts(): array
    {
        return ['scheduled_at' => 'datetime', 'duration_minutes' => 'integer'];
    }

    public static function rules(?ClinicModel $existing): array
    {
        return [
            'type' => ['required', Rule::in(['consultation', 'treatment', 'follow_up'])],
            'scheduled_at' => ['required', 'date'],
            'duration_minutes' => ['nullable', 'integer', 'min:5', 'max:600'],
            'status' => ['required', Rule::in(self::STATUSES)],
            'notes' => ['nullable', 'string', 'max:2000'],
        ];
    }

    public static function prepare(array $data, ?ClinicModel $existing): array
    {
        $data['scheduled_at'] = \App\Support\SalonTime::parse((string) $data['scheduled_at']);
        $data['duration_minutes'] ??= $existing?->duration_minutes
            ?? (isset($data['treatment_id']) ? Treatment::query()->whereKey($data['treatment_id'])->value('duration_minutes') : null) ?? 30;

        if (! empty($data['staff_id']) && in_array($data['status'], ['pending', 'confirmed'], true)) {
            // Two people saving at once must not both get the slot.
            Staff::query()->whereKey($data['staff_id'])->lockForUpdate()->first();
            $start = $data['scheduled_at']->copy();
            $end = $start->copy()->addMinutes((int) $data['duration_minutes']);

            $clash = self::query()
                ->where('staff_id', $data['staff_id'])
                ->whereIn('status', ['pending', 'confirmed'])
                ->when($existing, fn ($q) => $q->whereKeyNot($existing->getKey()))
                ->where('scheduled_at', '<', $end)
                ->where('scheduled_at', '>', $start->copy()->subHours(10))
                ->get()
                ->contains(fn (self $other) => $other->scheduled_at->copy()->addMinutes($other->duration_minutes)->gt($start));

            if ($clash) {
                throw ValidationException::withMessages(['scheduled_at' => ['This doctor already has an appointment at that time.']]);
            }
        }

        return $data;
    }

    public function label(): string
    {
        return $this->scheduled_at->format('j M Y, g:i A');
    }
}
