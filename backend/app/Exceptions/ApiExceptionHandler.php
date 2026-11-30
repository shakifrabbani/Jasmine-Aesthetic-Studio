<?php

declare(strict_types=1);

namespace App\Exceptions;

use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Auth\AuthenticationException;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Database\QueryException;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\App;
use Illuminate\Validation\ValidationException;
use Intervention\Image\Exceptions\DecoderException;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;
use Symfony\Component\HttpKernel\Exception\MethodNotAllowedHttpException;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;
use Symfony\Component\HttpKernel\Exception\TooManyRequestsHttpException;
use Throwable;

/**
 * Maps every exception the API can throw to the same
 * {success, message, errors?} JSON envelope ApiResponseTrait produces for
 * successful responses — a client never has to special-case error shape by
 * exception type, only by HTTP status code.
 *
 * Wired up from bootstrap/app.php's withExceptions() closure rather than a
 * classic app/Exceptions/Handler.php, which Laravel 11+ no longer ships by
 * default.
 */
final class ApiExceptionHandler
{
    public static function render(Throwable $e): JsonResponse
    {
        return match (true) {
            $e instanceof ValidationException => self::validation($e),
            // A file that looks like a picture but can't be read as one.
            $e instanceof DecoderException => self::json(
                'This picture could not be read. Please use a JPG, PNG or WebP photo.',
                422,
                ['image' => ['This picture could not be read. Please use a JPG, PNG or WebP photo.']],
            ),
            $e instanceof AuthenticationException => self::json(
                'Unauthenticated. Please log in to continue.',
                401,
            ),
            $e instanceof AuthorizationException => self::json(
                $e->getMessage() ?: 'You are not authorized to perform this action.',
                403,
            ),
            $e instanceof ModelNotFoundException => self::json(
                self::modelNotFoundMessage($e),
                404,
            ),
            $e instanceof NotFoundHttpException => self::json(
                'The requested endpoint does not exist.',
                404,
            ),
            $e instanceof MethodNotAllowedHttpException => self::json(
                'This HTTP method is not supported for this endpoint.',
                405,
            ),
            $e instanceof TooManyRequestsHttpException => self::json(
                'Too many requests. Please slow down and try again shortly.',
                429,
            ),
            $e instanceof QueryException => self::json(
                App::hasDebugModeEnabled() ? $e->getMessage() : 'A database error occurred.',
                500,
            ),
            $e instanceof HttpExceptionInterface => self::json(
                $e->getMessage() ?: 'An error occurred.',
                $e->getStatusCode(),
            ),
            default => self::json(
                App::hasDebugModeEnabled() ? $e->getMessage() : 'An unexpected error occurred.',
                500,
                App::hasDebugModeEnabled() ? [
                    'exception' => $e::class,
                    'file' => $e->getFile(),
                    'line' => $e->getLine(),
                ] : null,
            ),
        };
    }

    private static function validation(ValidationException $e): JsonResponse
    {
        return self::json('The given data was invalid.', 422, $e->errors());
    }

    private static function modelNotFoundMessage(ModelNotFoundException $e): string
    {
        $model = class_basename($e->getModel());

        return "{$model} not found.";
    }

    private static function json(string $message, int $status, mixed $errors = null): JsonResponse
    {
        $payload = ['success' => false, 'message' => $message];

        if ($errors !== null) {
            $payload['errors'] = $errors;
        }

        return new JsonResponse($payload, $status);
    }
}
