<?php

use App\Exceptions\ApiExceptionHandler;
use App\Http\Middleware\EnsureClinicMember;
use App\Http\Middleware\EnsureUserHasRole;
use App\Http\Middleware\ForceJsonResponse;
use App\Http\Middleware\RequireBranchContext;
use App\Http\Middleware\ResolveBranchContext;
use Illuminate\Auth\Middleware\Authenticate;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Request;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->api(prepend: [
            ForceJsonResponse::class,
        ]);

        $middleware->throttleApi();

        $middleware->alias([
            'branch.context' => ResolveBranchContext::class,
            'branch.required' => RequireBranchContext::class,
            'role' => EnsureUserHasRole::class,
            'clinic' => EnsureClinicMember::class,
        ]);

        // Branch resolution reads the authenticated user, so it must always
        // run after auth:sanctum regardless of how a route lists them; the
        // role gate and the required-branch guard in turn read what it set.
        $middleware->appendToPriorityList(Authenticate::class, ResolveBranchContext::class);
        $middleware->appendToPriorityList(ResolveBranchContext::class, EnsureUserHasRole::class);
        $middleware->appendToPriorityList(ResolveBranchContext::class, EnsureClinicMember::class);
        $middleware->appendToPriorityList(EnsureUserHasRole::class, RequireBranchContext::class);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->shouldRenderJsonWhen(fn (Request $request): bool => $request->is('api/*') || $request->expectsJson());

        $exceptions->render(fn (Throwable $e, Request $request) => $request->is('api/*')
            ? ApiExceptionHandler::render($e)
            : null);
    })->create();
