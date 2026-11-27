<?php

declare(strict_types=1);

namespace App\Http\Middleware;

use App\Enums\UserRole;
use App\Models\Branch;
use App\Support\BranchContext;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Runs right after auth:sanctum on every authenticated route and decides
 * which branch the request operates on (see BranchContext):
 *
 * - Branch Admin → locked to their own branch. Any X-Branch header they
 *   send is ignored; there is no way to widen or move this from the client.
 * - Super Admin  → all branches by default, or one branch when the client
 *   sends `X-Branch: <branch uuid>` (the admin panel's branch switcher). A
 *   `?branch=` query param is accepted too, for plain-URL downloads (PDFs,
 *   CSV exports) that can't carry a custom header.
 *
 * Also the single choke point for "may this account act at all": a
 * deactivated account, or a Branch Admin whose branch was deactivated or
 * deleted, is refused here even if it still holds a valid token.
 */
final class ResolveBranchContext
{
    public const string HEADER = 'X-Branch';

    public function __construct(private readonly BranchContext $context) {}

    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if (! $user) {
            return $next($request);
        }

        if (! $user->canOperate()) {
            return $this->forbidden($user->is_active
                ? 'Your branch is currently inactive. Please contact the Super Admin.'
                : 'Your account has been deactivated. Please contact the Super Admin.');
        }

        // Clinic accounts have no branch, and "no branch" means every branch:
        // they are let through to the clinic and their own account only.
        if ($user->role === UserRole::ClinicStaff && ! $request->is('api/v1/clinic/*', 'api/v1/auth/*', 'api/v1/profile', 'api/v1/profile/*')) {
            return $this->forbidden('This area belongs to the Aesthetic Studio.');
        }

        if ($user->isBranchBound()) {
            $this->context->set($user->branch, locked: true);

            return $next($request);
        }

        $requested = $request->header(self::HEADER) ?: $request->query('branch');

        if (is_string($requested) && $requested !== '' && $requested !== 'all') {
            $branch = Branch::query()->where('uuid', $requested)->first();

            if (! $branch) {
                return $this->json('The selected branch does not exist.', Response::HTTP_NOT_FOUND);
            }

            $this->context->set($branch);
        }

        return $next($request);
    }

    private function forbidden(string $message): Response
    {
        return $this->json($message, Response::HTTP_FORBIDDEN);
    }

    private function json(string $message, int $status): Response
    {
        return response()->json(['success' => false, 'message' => $message], $status);
    }
}
