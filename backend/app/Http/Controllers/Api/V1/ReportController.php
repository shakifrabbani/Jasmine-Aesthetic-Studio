<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Services\Interfaces\ExportServiceInterface;
use App\Services\Interfaces\ReportServiceInterface;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * One controller for all 9 report types rather than nine near-identical
 * ones — {type} is validated against REPORTS below, dispatched to the
 * matching ReportService method, and (for /export) flattened to a generic
 * headers+rows table ExportService can write as CSV/XLSX/PDF without
 * knowing anything about what a "report" is.
 */
class ReportController extends Controller
{
    private const array REPORTS = [
        'revenue', 'appointments', 'customers', 'staff-performance',
        'service-performance', 'expenses', 'payments', 'profit-loss', 'coupons',
    ];

    public function __construct(
        private readonly ReportServiceInterface $reports,
        private readonly ExportServiceInterface $export,
    ) {}

    public function show(Request $request, string $type): JsonResponse
    {
        $data = $this->generate($type, $this->filters($request));

        return $this->success($data, 'Report generated successfully.');
    }

    public function export(Request $request, string $type): StreamedResponse|Response
    {
        $data = $this->generate($type, $this->filters($request));
        [$headers, $rows] = $this->toTable($type, $data);
        $format = (string) $request->query('format', 'csv');
        $basename = $type.'-report-'.now()->format('Y-m-d');

        return match ($format) {
            'xlsx' => $this->export->excel("{$basename}.xlsx", $headers, $rows),
            'pdf' => $this->export->pdf("{$basename}.pdf", ucwords(str_replace('-', ' ', $type)).' Report', $headers, $rows),
            default => $this->export->csv("{$basename}.csv", $headers, $rows),
        };
    }

    private function generate(string $type, array $filters): array
    {
        if (! in_array($type, self::REPORTS, true)) {
            abort(404, 'Unknown report type.');
        }

        return match ($type) {
            'revenue' => $this->reports->revenue($filters),
            'appointments' => $this->reports->appointments($filters),
            'customers' => $this->reports->customers($filters),
            'staff-performance' => $this->reports->staffPerformance($filters),
            'service-performance' => $this->reports->servicePerformance($filters),
            'expenses' => $this->reports->expenses($filters),
            'payments' => $this->reports->payments($filters),
            'profit-loss' => $this->reports->profitAndLoss($filters),
            'coupons' => $this->reports->coupons($filters),
        };
    }

    private function filters(Request $request): array
    {
        return array_filter([
            'date_from' => $request->query('date_from'),
            'date_to' => $request->query('date_to'),
            'staff_uuid' => $request->query('staff_uuid'),
            'service_uuid' => $request->query('service_uuid'),
            'customer_uuid' => $request->query('customer_uuid'),
            'payment_method' => $request->query('payment_method'),
            'status' => $request->query('status'),
        ], fn ($v) => $v !== null && $v !== '');
    }

    /** @return array{0: string[], 1: array<int, array<int, mixed>>} */
    private function toTable(string $type, array $data): array
    {
        return match ($type) {
            'revenue' => [
                ['Date', 'Revenue', 'Bookings'],
                array_map(fn ($r) => [$r['date'], number_format($r['revenue'], 2), $r['bookings']], $data['by_day']),
            ],
            'appointments' => [
                ['Status', 'Count'],
                collect($data['by_status'])->map(fn ($count, $status) => [ucfirst($status), $count])->values()->all(),
            ],
            'customers' => [
                ['Name', 'Phone', 'Visits', 'Total Spent'],
                array_map(fn ($c) => [$c['name'], $c['phone'], $c['visits'], number_format($c['total_spent'], 2)], $data['customers']),
            ],
            'staff-performance' => [
                ['Name', 'Designation', 'Bookings', 'Revenue'],
                array_map(fn ($s) => [$s['name'], $s['designation'], $s['bookings'], number_format($s['revenue'], 2)], $data['staff']),
            ],
            'service-performance' => [
                ['Name', 'Category', 'Bookings', 'Revenue'],
                array_map(fn ($s) => [$s['name'], $s['category'], $s['bookings'], number_format($s['revenue'], 2)], $data['services']),
            ],
            'expenses' => [
                ['Category', 'Count', 'Total'],
                array_map(fn ($e) => [ucfirst($e['category']), $e['count'], number_format($e['total'], 2)], $data['by_category']),
            ],
            'payments' => [
                ['Method', 'Status', 'Count', 'Total'],
                array_map(fn ($p) => [ucfirst($p['method']), ucfirst($p['status']), $p['count'], number_format($p['total'], 2)], $data['by_method']),
            ],
            'profit-loss' => [
                ['Metric', 'Amount'],
                [['Revenue', number_format($data['revenue'], 2)], ['Expenses', number_format($data['expenses'], 2)], ['Profit', number_format($data['profit'], 2)]],
            ],
            'coupons' => [
                ['Code', 'Redemptions', 'Total Discount'],
                array_map(fn ($c) => [$c['code'], $c['redemptions'], number_format($c['total_discount'], 2)], $data['coupons']),
            ],
            default => [[], []],
        };
    }
}
