<?php

declare(strict_types=1);

namespace App\Http\Middleware;

use App\Enums\UserRole;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Route-level role gate: `->middleware('role:super_admin')`. Several roles
 * may be listed (`role:super_admin,branch_admin`). Used for whole surfaces
 * that only the Super Admin owns — branches, user accounts, the shared
 * service catalogue, and every website/CMS/marketing module.
 */
final class EnsureUserHasRole
{
    public function handle(Request $request, Closure $next, string ...$roles): Response
    {
        $role = $request->user()?->role;
        $allowed = array_map(fn (string $value) => UserRole::from($value), $roles);

        if (! $role instanceof UserRole || ! in_array($role, $allowed, true)) {
            return response()->json([
                'success' => false,
                'message' => $role === UserRole::PosUser
                    ? 'POS logins can only be used on the branch POS app.'
                    : 'This area is restricted to the Super Admin.',
            ], Response::HTTP_FORBIDDEN);
        }

        return $next($request);
    }
}
