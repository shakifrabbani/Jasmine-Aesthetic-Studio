<?php

declare(strict_types=1);

namespace App\Http\Middleware;

use App\Support\ClinicAccess;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/** The skin clinic is for the Super Admin, clinic accounts and tills the Super Admin allowed it: never a Branch Admin. */
final class EnsureClinicMember
{
    public function handle(Request $request, Closure $next): Response
    {
        if (! ClinicAccess::isMember($request->user())) {
            return response()->json(['success' => false, 'message' => 'This area belongs to the skin clinic.'], Response::HTTP_FORBIDDEN);
        }

        return $next($request);
    }
}
