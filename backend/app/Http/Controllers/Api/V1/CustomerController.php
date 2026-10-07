<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Customer\AdjustRewardPointsRequest;
use App\Http\Requests\Customer\StoreCustomerRequest;
use App\Http\Requests\Customer\UpdateCustomerRequest;
use App\Http\Resources\CustomerResource;
use App\Services\Interfaces\CustomerServiceInterface;
use App\Support\Money;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use InvalidArgumentException;
use Symfony\Component\HttpFoundation\StreamedResponse;

class CustomerController extends Controller
{
    public function __construct(private readonly CustomerServiceInterface $customers) {}

    public function index(): JsonResponse
    {
        $perPage = (int) request()->integer('per_page', 15);

        return $this->success(CustomerResource::collection($this->customers->list($perPage)), 'Customers retrieved successfully.');
    }

    public function show(string $customer): JsonResponse
    {
        return $this->success(new CustomerResource($this->customers->find($customer)), 'Customer retrieved successfully.');
    }

    public function store(StoreCustomerRequest $request): JsonResponse
    {
        $customer = $this->customers->create($request->safe()->except('profile_image'), $request->file('profile_image'), $request->user());

        return $this->created(new CustomerResource($customer), 'Customer created successfully.');
    }

    public function update(UpdateCustomerRequest $request, string $customer): JsonResponse
    {
        $updated = $this->customers->update(
            $customer,
            $request->safe()->except('profile_image'),
            $request->file('profile_image'),
            $request->user(),
        );

        return $this->success(new CustomerResource($updated), 'Customer updated successfully.');
    }

    public function destroy(Request $request, string $customer): JsonResponse
    {
        $this->customers->delete($customer, $request->user());

        return $this->deleted('Customer deleted successfully.');
    }

    public function adjustRewardPoints(AdjustRewardPointsRequest $request, string $customer): JsonResponse
    {
        try {
            $updated = $this->customers->adjustRewardPoints(
                $customer,
                (int) $request->validated('points'),
                $request->validated('reason'),
                $request->user(),
            );
        } catch (InvalidArgumentException $e) {
            return $this->error($e->getMessage(), 422);
        }

        return $this->success(new CustomerResource($updated), 'Reward points updated successfully.');
    }

    /** Respects the same ?search=/?filter[]= the list view is currently showing. */
    public function export(): StreamedResponse
    {
        $customers = $this->customers->allForExport();

        $filename = 'customers-'.now()->format('Y-m-d').'.csv';

        return response()->streamDownload(function () use ($customers) {
            $handle = fopen('php://output', 'w');

            fputcsv($handle, ['Name', 'Phone', 'Email', 'Membership Tier', 'Reward Points', 'Bookings', 'Total Spent ('.Money::currency().')', 'Joined']);

            foreach ($customers as $customer) {
                fputcsv($handle, [
                    $customer->name,
                    $customer->phone,
                    $customer->email,
                    $customer->membership_tier->label(),
                    $customer->reward_points,
                    $customer->bookings_count ?? 0,
                    number_format((float) ($customer->total_spent ?? 0), 2, '.', ''),
                    $customer->created_at?->toDateString(),
                ]);
            }

            fclose($handle);
        }, $filename, ['Content-Type' => 'text/csv']);
    }
}
