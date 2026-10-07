<?php

declare(strict_types=1);

namespace App\Services\Interfaces;

use App\Models\User;
use Illuminate\Database\Eloquent\Model;

interface ActivityLogServiceInterface
{
    /**
     * @param  string  $action  dot-namespaced, e.g. "service.created" — matches
     *                          the convention DemoDataSeeder already uses, since
     *                          RecentActivities on the dashboard renders these.
     */
    public function log(?User $actor, string $action, string $description, ?Model $subject = null): void;
}
