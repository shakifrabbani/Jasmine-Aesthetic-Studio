<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Finance\StoreExpenseRequest;
use App\Http\Requests\Finance\UpdateExpenseRequest;
use App\Http\Resources\ExpenseResource;
use App\Models\Expense;
use App\Services\Interfaces\ExpenseServiceInterface;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ExpenseController extends Controller
{
    public function __construct(private readonly ExpenseServiceInterface $expenses) {}

    public function index(): JsonResponse
    {
        $this->authorize('viewAny', Expense::class);
        $perPage = (int) request()->integer('per_page', 15);

        return $this->success(ExpenseResource::collection($this->expenses->list($perPage)), 'Expenses retrieved successfully.');
    }

    public function trashed(): JsonResponse
    {
        $this->authorize('viewAny', Expense::class);
        $perPage = (int) request()->integer('per_page', 15);

        return $this->success(ExpenseResource::collection($this->expenses->trashed($perPage)), 'Trashed expenses retrieved successfully.');
    }

    public function show(string $expense): JsonResponse
    {
        $found = $this->expenses->find($expense);
        $this->authorize('view', $found);

        return $this->success(new ExpenseResource($found), 'Expense retrieved successfully.');
    }

    public function store(StoreExpenseRequest $request): JsonResponse
    {
        $this->authorize('create', Expense::class);
        $expense = $this->expenses->create($request->safe()->except('receipt'), $request->file('receipt'), $request->user());

        return $this->created(new ExpenseResource($expense), 'Expense logged successfully.');
    }

    public function update(UpdateExpenseRequest $request, string $expense): JsonResponse
    {
        $this->authorize('update', $this->expenses->find($expense));
        $updated = $this->expenses->update($expense, $request->safe()->except('receipt'), $request->file('receipt'), $request->user());

        return $this->success(new ExpenseResource($updated), 'Expense updated successfully.');
    }

    public function destroy(Request $request, string $expense): JsonResponse
    {
        $this->authorize('delete', $this->expenses->find($expense));
        $this->expenses->delete($expense, $request->user());

        return $this->deleted('Expense deleted successfully.');
    }

    public function restore(Request $request, string $expense): JsonResponse
    {
        $this->authorize('restore', Expense::class);
        $restored = $this->expenses->restore($expense, $request->user());

        return $this->success(new ExpenseResource($restored), 'Expense restored successfully.');
    }

    /** Respects the same ?search=/?filter[]=/?date_from=/?date_to= the list view is currently showing. */
    public function export(): StreamedResponse
    {
        $this->authorize('viewAny', Expense::class);
        // Same as InvoiceController::export() — never the list's current page.
        request()->merge(['page' => 1]);
        $expenses = $this->expenses->list(PHP_INT_MAX)->getCollection();
        $filename = 'expenses-'.now()->format('Y-m-d').'.csv';

        return response()->streamDownload(function () use ($expenses) {
            $handle = fopen('php://output', 'w');
            fputcsv($handle, ['Title', 'Category', 'Amount', 'Date', 'Payment Method', 'Description']);

            foreach ($expenses as $expense) {
                fputcsv($handle, [
                    $expense->title,
                    $expense->category->label(),
                    number_format((float) $expense->amount, 2, '.', ''),
                    $expense->date?->toDateString(),
                    $expense->payment_method?->label(),
                    $expense->description,
                ]);
            }

            fclose($handle);
        }, $filename, ['Content-Type' => 'text/csv']);
    }
}
