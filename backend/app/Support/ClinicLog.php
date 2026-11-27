<?php

declare(strict_types=1);

namespace App\Support;

use App\Models\Clinic\ClinicModel;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/** The clinic's audit trail and its notification inbox. */
final class ClinicLog
{
    /** @param string[] $changedFields field names only, never values */
    public static function audit(?User $user, string $action, string $module, string $description, ?ClinicModel $subject = null, array $changedFields = []): void
    {
        DB::table('clinic_audit_logs')->insert([
            'user_id' => $user?->id,
            'action' => $action,
            'module' => $module,
            'subject_uuid' => $subject?->uuid,
            'description' => Str::limit($description, 250),
            'changed_fields' => $changedFields === [] ? null : json_encode(array_values($changedFields)),
            'ip' => request()->ip(),
            'created_at' => now(),
            'updated_at' => now(),
        ]);
    }

    public static function notify(string $module, string $title, ?string $body = null): void
    {
        DB::table('clinic_notifications')->insert([
            'uuid' => (string) Str::uuid(),
            'module' => $module,
            'title' => $title,
            'body' => $body === null ? null : Str::limit($body, 250),
            'created_at' => now(),
            'updated_at' => now(),
        ]);
    }
}
