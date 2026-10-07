<?php

declare(strict_types=1);

namespace App\Traits;

use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Http\Resources\Json\ResourceCollection;
use Illuminate\Pagination\AbstractPaginator;
use Symfony\Component\HttpFoundation\Response;

/**
 * Every controller response in the API goes through one of these three
 * methods, so every endpoint — across every module — replies with the same
 * JSON envelope shape. A frontend/mobile client only ever needs to learn
 * this shape once: {success, message, data} or {success, message, errors}.
 */
trait ApiResponseTrait
{
    protected function success(
        mixed $data = null,
        string $message = 'Request completed successfully.',
        int $code = Response::HTTP_OK,
    ): JsonResponse {
        if ($data instanceof AbstractPaginator) {
            return $this->paginated($data, $message, $code);
        }

        if ($data instanceof ResourceCollection && $data->resource instanceof AbstractPaginator) {
            return $this->paginated($data, $message, $code);
        }

        return response()->json([
            'success' => true,
            'message' => $message,
            'data' => $data,
        ], $code);
    }

    protected function created(
        mixed $data = null,
        string $message = 'Resource created successfully.',
    ): JsonResponse {
        return $this->success($data, $message, Response::HTTP_CREATED);
    }

    protected function deleted(string $message = 'Resource deleted successfully.'): JsonResponse
    {
        return response()->json([
            'success' => true,
            'message' => $message,
            'data' => null,
        ], Response::HTTP_OK);
    }

    protected function error(
        string $message = 'Something went wrong.',
        int $code = Response::HTTP_BAD_REQUEST,
        mixed $errors = null,
    ): JsonResponse {
        $payload = [
            'success' => false,
            'message' => $message,
        ];

        if ($errors !== null) {
            $payload['errors'] = $errors;
        }

        return response()->json($payload, $code);
    }

    /**
     * A paginator/resource-collection gets `data` (the page's items) plus a
     * `meta` block with paging info — kept separate from `data` so a client
     * can render the list without special-casing paginated vs. non-paginated
     * responses.
     */
    protected function paginated(
        AbstractPaginator|ResourceCollection $data,
        string $message = 'Request completed successfully.',
        int $code = Response::HTTP_OK,
    ): JsonResponse {
        $resource = $data instanceof ResourceCollection ? $data->resolve() : $data->items();
        $paginator = $data instanceof ResourceCollection ? $data->resource : $data;

        return response()->json([
            'success' => true,
            'message' => $message,
            'data' => $resource,
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
                'last_page' => $paginator->lastPage(),
                'from' => $paginator->firstItem(),
                'to' => $paginator->lastItem(),
            ],
        ], $code);
    }

    protected function resource(JsonResource $resource, string $message = 'Request completed successfully.'): JsonResponse
    {
        return response()->json([
            'success' => true,
            'message' => $message,
            'data' => $resource,
        ]);
    }
}
