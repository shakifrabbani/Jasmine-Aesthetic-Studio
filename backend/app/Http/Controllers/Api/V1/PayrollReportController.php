<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Services\Interfaces\ExportServiceInterface;
use App\Services\Payroll\PayrollReportService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class PayrollReportController extends Controller
{
    public function __construct(
        private readonly PayrollReportService $reports,
        private readonly ExportServiceInterface $export,
    ) {}

    public function index(Request $request): JsonResponse
    {
        return $this->success($this->reports->build($this->filters($request)), 'Payroll report retrieved successfully.');
    }

    public function export(Request $request): Response
    {
        [$headers, $rows] = $this->reports->table($this->reports->build($this->filters($request)));
        $report = $request->query('from', now()->format('Y-m'));
        $basename = 'payroll-report-'.$report.($request->query('to') && $request->query('to') !== $report ? '-to-'.$request->query('to') : '');

        return match ($request->query('format', 'csv')) {
            'xlsx' => $this->export->excel("{$basename}.xlsx", $headers, $rows),
            'pdf' => $this->export->pdf("{$basename}.pdf", 'Payroll Report', $headers, $rows),
            default => $this->export->csv("{$basename}.csv", $headers, $rows),
        };
    }

    /** @return array<string, mixed> */
    private function filters(Request $request): array
    {
        return $request->validate([
            'from' => ['nullable', 'regex:/^\d{4}-(0[1-9]|1[0-2])$/'],
            'to' => ['nullable', 'regex:/^\d{4}-(0[1-9]|1[0-2])$/', 'after_or_equal:from'],
            'staff_uuid' => ['nullable', 'uuid'],
            'payment_status' => ['nullable', 'in:unpaid,partially_paid,paid'],
            'status' => ['nullable', 'in:draft,pending_approval,approved'],
            'format' => ['nullable', 'in:csv,xlsx,pdf'],
        ]);
    }
}
