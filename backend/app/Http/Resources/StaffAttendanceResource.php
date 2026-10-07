<?php

declare(strict_types=1);

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin \App\Models\StaffAttendance */
class StaffAttendanceResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'uuid' => $this->uuid,
            'date' => $this->date->toDateString(),
            'status' => $this->status->value,
            'check_in' => $this->check_in,
            'check_out' => $this->check_out,
            'notes' => $this->notes,
        ];
    }
}
