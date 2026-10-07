<?php

declare(strict_types=1);

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Every /api/* request is treated as wanting JSON, regardless of its Accept
 * header — otherwise a client that forgets to send `Accept: application/json`
 * (easy to do from a plain fetch() or curl) gets Laravel's HTML error page
 * on a validation failure or 404 instead of our JSON envelope.
 */
class ForceJsonResponse
{
    public function handle(Request $request, Closure $next): Response
    {
        $request->headers->set('Accept', 'application/json');

        return $next($request);
    }
}
