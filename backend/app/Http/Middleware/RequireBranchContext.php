<?php

declare(strict_types=1);

namespace App\Http\Middleware;

use App\Support\BranchContext;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * For surfaces that only make sense for one specific branch — the POS. A
 * Branch Admin always has one; a Super Admin must pick one (X-Branch) first,
 * otherwise "today's sales" or a checkout would have no branch to belong to.
 */
final class RequireBranchContext
{
    public function __construct(private readonly BranchContext $context) {}

    public function handle(Request $request, Closure $next): Response
    {
        if (! $this->context->has()) {
            return response()->json([
                'success' => false,
                'message' => 'Select a branch first.',
                'errors' => ['branch_uuid' => ['Select a branch first.']],
            ], Response::HTTP_UNPROCESSABLE_ENTITY);
        }

        return $next($request);
    }
}
