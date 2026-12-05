<?php

declare(strict_types=1);

namespace App\Services;

use App\Models\Clinic\Product;
use App\Models\Clinic\Supplier;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/**
 * The pharmacy's reports, every figure from the records (batches, purchases, bills, returns, movements).
 * Each answers { title, columns: [{key, label, as}], rows, totals }. Money is kept apart as the books
 * need it: sales at what was charged, the bill discount's share, tax, returns, the cost of what was sold
 * (from the batches it came from) and the gross profit.
 */
final class PharmacyReports
{
    public const array TYPES = [
        'stock', 'stock-by-category', 'stock-by-batch', 'low-stock', 'expiring', 'expired', 'purchases', 'purchase-returns',
        'sales', 'dispensing', 'sales-returns', 'movements', 'valuation', 'profitability', 'supplier-outstanding', 'daily-sales', 'monthly-sales',
    ];

    public function report(string $type, Carbon $from, Carbon $to, int $days = 30): array
    {
        return match ($type) {
            'stock' => $this->stock(),
            'stock-by-category' => $this->byCategory(),
            'stock-by-batch' => $this->batches('Stock by batch', fn ($q) => $q),
            'low-stock' => $this->lowStock(),
            'expiring' => $this->batches("Expiring within {$days} days", fn ($q) => $q->whereDate('b.expires_on', '>=', today())->whereDate('b.expires_on', '<=', today()->addDays($days))),
            'expired' => $this->batches('Expired stock still on the shelf', fn ($q) => $q->whereDate('b.expires_on', '<', today())),
            'purchases' => $this->purchases($from, $to),
            'purchase-returns' => $this->purchaseReturns($from, $to),
            'sales' => $this->sales($from, $to),
            'dispensing' => $this->dispensing($from, $to),
            'sales-returns' => $this->salesReturns($from, $to),
            'movements' => $this->movements($from, $to),
            'valuation' => $this->valuation(),
            'profitability' => $this->profitability($from, $to),
            'supplier-outstanding' => $this->suppliers(),
            'daily-sales' => $this->period($from, $to, 'day'),
            'monthly-sales' => $this->period($from, $to, 'month'),
        };
    }

    private function out(string $title, array $columns, Collection|array $rows, array $sum = []): array
    {
        $rows = collect($rows)->map(fn ($r) => (array) $r)->values();
        $totals = [];
        foreach ($sum as $key) {
            $totals[$key] = round((float) $rows->sum($key), 2);
        }

        return ['title' => $title, 'columns' => array_map(fn ($c) => ['key' => $c[0], 'label' => $c[1], 'as' => $c[2] ?? 'text'], $columns), 'rows' => $rows->all(), 'totals' => $totals];
    }

    /** Good stock per item, its value at cost (batch by batch) and at the selling price. */
    private function stockRows(): Collection
    {
        $batches = DB::table('clinic_batches')->where('quantity', '>', 0)->get()->groupBy('product_id');
        $packs = DB::table('clinic_product_units')->whereNull('deleted_at')->orderByDesc('base_quantity')->get()->groupBy('product_id');

        return Product::query()->whereNull('deleted_at')->orderBy('name')->get()->map(function (Product $p) use ($batches, $packs) {
            $own = $batches->get($p->id, collect());
            $expired = $own->filter(fn ($b) => $b->expires_on !== null && $b->expires_on < today()->toDateString())->sum('quantity');
            $cost = $own->sum(fn ($b) => $b->quantity * (float) ($b->cost_per_base ?? $p->cost_price ?? 0));
            $next = $own->filter(fn ($b) => $b->expires_on !== null && $b->expires_on >= today()->toDateString())->min('expires_on');
            $status = match (true) {
                $p->stock_quantity <= 0 => 'Out of stock',
                $p->stock_quantity - $expired <= 0 => 'Expired',
                $next !== null && $next <= today()->addDays(Product::EXPIRY_WARNING_DAYS)->toDateString() => 'Expiring soon',
                $p->stock_quantity <= $p->low_stock_threshold => 'Low stock',
                default => 'In stock',
            };

            return [
                'name' => $p->name, 'generic_name' => $p->generic_name, 'brand' => $p->brand, 'category' => $p->category, 'sku' => $p->sku, 'barcode' => $p->barcode,
                'type' => $p->type, 'base_unit' => $p->base_unit, 'stock' => $p->stock_quantity, 'sellable' => $p->stock_quantity - $expired, 'expired' => $expired,
                'in_packs' => $this->inPacks($p->stock_quantity, $p->base_unit, $packs->get($p->id, collect())), 'next_expiry' => $next,
                'value_at_cost' => round($cost, 2), 'value_at_price' => round(($p->stock_quantity - $expired) * (float) $p->price, 2), 'status' => $status,
                'low_at' => $p->low_stock_threshold,
            ];
        });
    }

    /** 1,234 tablets with boxes of 100 and strips of 10: "12 Box + 3 Strip + 4 tablet". */
    private function inPacks(int $quantity, string $base, Collection $packs): string
    {
        if ($quantity <= 0 || $packs->isEmpty()) {
            return "{$quantity} {$base}";
        }
        $parts = [];
        foreach ($packs as $pack) {
            if ($quantity >= $pack->base_quantity) {
                $parts[] = intdiv($quantity, $pack->base_quantity).' '.$pack->name;
                $quantity %= $pack->base_quantity;
            }
        }
        if ($quantity > 0) {
            $parts[] = "{$quantity} {$base}";
        }

        return implode(' + ', $parts);
    }

    private function stock(): array
    {
        return $this->out('Current stock', [
            ['name', 'Item'], ['generic_name', 'Generic'], ['category', 'Category'], ['sku', 'Code'], ['stock', 'Stock (base units)', 'number'], ['base_unit', 'Unit'],
            ['in_packs', 'In packs'], ['expired', 'Expired', 'number'], ['next_expiry', 'Next expiry', 'date'], ['value_at_cost', 'Value at cost', 'money'], ['value_at_price', 'Value at price', 'money'], ['status', 'Status'],
        ], $this->stockRows(), ['value_at_cost', 'value_at_price']);
    }

    private function valuation(): array
    {
        $rows = $this->stockRows()->filter(fn ($r) => $r['stock'] > 0)->map(fn ($r) => $r + ['potential_profit' => round($r['value_at_price'] - $r['value_at_cost'], 2)]);

        return $this->out('Stock valuation', [
            ['name', 'Item'], ['stock', 'Stock', 'number'], ['base_unit', 'Unit'], ['value_at_cost', 'At cost', 'money'], ['value_at_price', 'At selling price', 'money'], ['potential_profit', 'Potential profit', 'money'],
        ], $rows, ['value_at_cost', 'value_at_price', 'potential_profit']);
    }

    private function byCategory(): array
    {
        $rows = $this->stockRows()->groupBy(fn ($r) => $r['category'] ?: 'Uncategorised')->map(fn ($g, $cat) => [
            'category' => $cat, 'items' => $g->count(), 'in_stock' => $g->where('stock', '>', 0)->count(), 'low' => $g->where('status', 'Low stock')->count(),
            'value_at_cost' => round($g->sum('value_at_cost'), 2), 'value_at_price' => round($g->sum('value_at_price'), 2),
        ])->sortBy('category');

        return $this->out('Stock by category', [['category', 'Category'], ['items', 'Items', 'number'], ['in_stock', 'In stock', 'number'], ['low', 'Low', 'number'], ['value_at_cost', 'Value at cost', 'money'], ['value_at_price', 'Value at price', 'money']], $rows, ['items', 'value_at_cost', 'value_at_price']);
    }

    private function lowStock(): array
    {
        return $this->out('Low stock', [['name', 'Item'], ['category', 'Category'], ['stock', 'Stock', 'number'], ['base_unit', 'Unit'], ['low_at', 'Warn at', 'number'], ['status', 'Status']],
            $this->stockRows()->filter(fn ($r) => $r['stock'] <= $r['low_at'])->values());
    }

    private function batches(string $title, callable $filter): array
    {
        $rows = $filter(DB::table('clinic_batches as b')->join('clinic_products as p', 'p.id', '=', 'b.product_id')->leftJoin('clinic_suppliers as s', 's.id', '=', 'b.supplier_id')
            ->whereNull('p.deleted_at')->where('b.quantity', '>', 0))
            ->orderByRaw('case when b.expires_on is null then 1 else 0 end')->orderBy('b.expires_on')->orderBy('p.name')
            ->get(['p.name', 'p.base_unit', 'b.batch_number', 'b.manufactured_on', 'b.expires_on', 'b.received_quantity', 'b.quantity', 'b.cost_per_base', 'p.cost_price', 's.name as supplier'])
            ->map(fn ($b) => [...(array) $b, 'value_at_cost' => round($b->quantity * (float) ($b->cost_per_base ?? $b->cost_price ?? 0), 2)]);

        return $this->out($title, [
            ['name', 'Item'], ['batch_number', 'Batch'], ['supplier', 'Supplier'], ['manufactured_on', 'Made', 'date'], ['expires_on', 'Expires', 'date'],
            ['received_quantity', 'Received', 'number'], ['quantity', 'Left', 'number'], ['base_unit', 'Unit'], ['value_at_cost', 'Value at cost', 'money'],
        ], $rows, ['quantity', 'value_at_cost']);
    }

    private function purchases(Carbon $from, Carbon $to): array
    {
        $rows = DB::table('clinic_purchases as p')->join('clinic_suppliers as s', 's.id', '=', 'p.supplier_id')->whereNull('p.deleted_at')
            ->whereBetween('p.purchased_on', [$from->toDateString(), $to->toDateString()])->orderBy('p.purchased_on')->orderBy('p.id')
            ->get(['p.number', 'p.purchased_on', 's.name as supplier', 'p.supplier_invoice_no', 'p.subtotal', 'p.discount', 'p.tax', 'p.total', 'p.returned_amount', 'p.paid_amount'])
            ->map(fn ($p) => [...(array) $p, 'due' => round(max(0, (float) $p->total - (float) $p->returned_amount - (float) $p->paid_amount), 2)]);

        return $this->out('Purchases', [
            ['number', 'Purchase'], ['purchased_on', 'Date', 'date'], ['supplier', 'Supplier'], ['supplier_invoice_no', 'Supplier invoice'], ['subtotal', 'Goods', 'money'],
            ['discount', 'Discount', 'money'], ['tax', 'Tax', 'money'], ['total', 'Total', 'money'], ['returned_amount', 'Returned', 'money'], ['paid_amount', 'Paid', 'money'], ['due', 'Owed', 'money'],
        ], $rows, ['subtotal', 'discount', 'tax', 'total', 'returned_amount', 'paid_amount', 'due']);
    }

    private function purchaseReturns(Carbon $from, Carbon $to): array
    {
        $rows = DB::table('clinic_purchase_return_items as i')->join('clinic_purchase_returns as r', 'r.id', '=', 'i.purchase_return_id')->join('clinic_purchases as p', 'p.id', '=', 'r.purchase_id')
            ->join('clinic_suppliers as s', 's.id', '=', 'r.supplier_id')->join('clinic_purchase_items as pi', 'pi.id', '=', 'i.purchase_item_id')->join('clinic_products as pr', 'pr.id', '=', 'pi.product_id')
            ->whereNull('r.deleted_at')->whereBetween('r.returned_on', [$from->toDateString(), $to->toDateString()])->orderBy('r.id')
            ->get(['r.number', 'r.returned_on', 'p.number as purchase', 's.name as supplier', 'pr.name', 'pi.batch_number', 'i.base_quantity', 'pr.base_unit', 'i.amount', 'r.reason']);

        return $this->out('Purchase returns', [['number', 'Return'], ['returned_on', 'Date', 'date'], ['purchase', 'Purchase'], ['supplier', 'Supplier'], ['name', 'Item'], ['batch_number', 'Batch'], ['base_quantity', 'Quantity', 'number'], ['base_unit', 'Unit'], ['amount', 'Value', 'money'], ['reason', 'Reason']], $rows, ['amount']);
    }

    /** Sold lines (live bills): charged, the bill discount's share, tax, returned, cost, profit. */
    private function soldLines(Carbon $from, Carbon $to): Collection
    {
        $returns = DB::table('clinic_sales_return_items')->selectRaw('invoice_item_id, sum(amount) as amount')->groupBy('invoice_item_id')->pluck('amount', 'invoice_item_id');

        return DB::table('clinic_invoice_items as i')->join('clinic_invoices as v', 'v.id', '=', 'i.invoice_id')->join('clinic_products as p', 'p.id', '=', 'i.product_id')
            ->leftJoin('clinic_patients as pt', 'pt.id', '=', 'v.patient_id')
            ->where('i.kind', 'product')->where('v.status', '!=', 'void')->whereNull('v.deleted_at')->whereBetween('v.issued_at', [$from, $to])
            ->orderBy('v.issued_at')->orderBy('i.id')
            ->get(['i.id', 'v.issued_at', 'v.number as invoice', 'pt.name as patient', 'p.name', 'p.type', 'p.category', 'i.unit_name', 'i.quantity', 'i.returned_quantity', 'i.base_quantity', 'i.unit_base_quantity', 'i.unit_price', 'i.unit_cost', 'i.amount', 'i.tax_amount', 'v.discount', 'v.subtotal', 'i.prescription_item_id'])
            ->map(function ($l) use ($returns) {
                $discount = (float) $l->subtotal > 0 ? (float) $l->amount * (float) $l->discount / (float) $l->subtotal : 0;
                $kept = $l->quantity - $l->returned_quantity;
                $cost = $l->unit_cost === null ? null : (float) $l->unit_cost * $kept;
                $returned = (float) ($returns[$l->id] ?? 0);
                $net = (float) $l->amount - $discount - ($returned - ((float) $l->tax_amount * $l->returned_quantity / max(1, $l->quantity)));

                return [
                    'date' => Carbon::parse($l->issued_at)->toDateString(), 'invoice' => $l->invoice, 'patient' => $l->patient, 'name' => $l->name, 'type' => $l->type, 'category' => $l->category,
                    'pack' => $l->unit_name, 'quantity' => $l->quantity, 'returned_quantity' => $l->returned_quantity, 'base_quantity' => $l->base_quantity ?? $l->quantity,
                    'sales' => round((float) $l->amount, 2), 'discount' => round($discount, 2), 'tax' => round((float) $l->tax_amount, 2), 'returns' => round($returned, 2),
                    'net_sales' => round($net, 2), 'cost' => $cost === null ? null : round($cost, 2), 'profit' => $cost === null ? null : round($net - $cost, 2),
                    'dispensed' => $l->prescription_item_id !== null,
                ];
            });
    }

    private function sales(Carbon $from, Carbon $to): array
    {
        return $this->out('Medicine & product sales', [
            ['date', 'Date', 'date'], ['invoice', 'Bill'], ['patient', 'Patient'], ['name', 'Item'], ['pack', 'Pack'], ['quantity', 'Qty', 'number'], ['base_quantity', 'Base units', 'number'],
            ['sales', 'Charged', 'money'], ['discount', 'Discount', 'money'], ['tax', 'Tax', 'money'], ['returns', 'Returned', 'money'], ['net_sales', 'Net sales', 'money'], ['cost', 'Cost', 'money'], ['profit', 'Gross profit', 'money'],
        ], $this->soldLines($from, $to), ['sales', 'discount', 'tax', 'returns', 'net_sales', 'cost', 'profit']);
    }

    private function dispensing(Carbon $from, Carbon $to): array
    {
        $rows = DB::table('clinic_invoice_items as i')->join('clinic_invoices as v', 'v.id', '=', 'i.invoice_id')->join('clinic_prescription_items as r', 'r.id', '=', 'i.prescription_item_id')
            ->join('clinic_consultations as c', 'c.id', '=', 'r.consultation_id')->leftJoin('clinic_staff as d', 'd.id', '=', 'c.staff_id')->leftJoin('clinic_patients as pt', 'pt.id', '=', 'v.patient_id')
            ->where('v.status', '!=', 'void')->whereNull('v.deleted_at')->whereBetween('v.issued_at', [$from, $to])->orderBy('v.issued_at')
            ->get(['v.issued_at', 'v.number as invoice', 'pt.name as patient', 'pt.mrn', 'r.name as medicine', 'i.unit_name', 'i.quantity', 'i.base_quantity', 'r.dosage', 'd.name as doctor', 'i.amount'])
            ->map(fn ($r) => [...(array) $r, 'issued_at' => Carbon::parse($r->issued_at)->toDateString()]);

        return $this->out('Dispensed against prescriptions', [['issued_at', 'Date', 'date'], ['invoice', 'Bill'], ['patient', 'Patient'], ['mrn', 'File no.'], ['medicine', 'Medicine'], ['unit_name', 'Pack'], ['quantity', 'Qty', 'number'], ['base_quantity', 'Base units', 'number'], ['dosage', 'How to take'], ['doctor', 'Doctor'], ['amount', 'Amount', 'money']], $rows, ['amount']);
    }

    private function salesReturns(Carbon $from, Carbon $to): array
    {
        $rows = DB::table('clinic_sales_return_items as i')->join('clinic_sales_returns as r', 'r.id', '=', 'i.sales_return_id')->join('clinic_invoices as v', 'v.id', '=', 'r.invoice_id')
            ->join('clinic_invoice_items as li', 'li.id', '=', 'i.invoice_item_id')->leftJoin('clinic_patients as pt', 'pt.id', '=', 'v.patient_id')
            ->whereNull('r.deleted_at')->whereBetween('r.created_at', [$from, $to])->orderBy('r.id')
            ->get(['r.number', 'r.created_at', 'v.number as invoice', 'pt.name as patient', 'li.description', 'i.quantity', 'li.unit_name', 'i.base_quantity', 'i.condition', 'i.restocked', 'i.amount', 'r.reason'])
            ->map(fn ($r) => [...(array) $r, 'created_at' => Carbon::parse($r->created_at)->toDateString(), 'restocked' => $r->restocked ? 'Yes' : 'No']);

        return $this->out('Returns from patients', [['number', 'Return'], ['created_at', 'Date', 'date'], ['invoice', 'Bill'], ['patient', 'Patient'], ['description', 'Item'], ['quantity', 'Qty', 'number'], ['unit_name', 'Pack'], ['condition', 'Condition'], ['restocked', 'Back in stock'], ['amount', 'Value', 'money'], ['reason', 'Reason']], $rows, ['amount']);
    }

    private function movements(Carbon $from, Carbon $to): array
    {
        $rows = DB::table('clinic_stock_movements as m')->join('clinic_products as p', 'p.id', '=', 'm.product_id')->leftJoin('clinic_batches as b', 'b.id', '=', 'm.batch_id')
            ->leftJoin('users as u', 'u.id', '=', 'm.user_id')->leftJoin('clinic_invoices as v', 'v.id', '=', 'm.invoice_id')
            ->whereBetween('m.created_at', [$from, $to])->orderBy('m.id')->limit(2000)
            ->get(['m.created_at', 'p.name', 'b.batch_number', 'm.type', 'm.change', 'p.base_unit', 'm.unit_quantity', 'm.unit_name', 'm.balance', 'v.number as invoice', 'u.name as user', 'm.note'])
            ->map(fn ($m) => [...(array) $m, 'created_at' => Carbon::parse($m->created_at)->format('Y-m-d H:i'), 'type' => str_replace('_', ' ', $m->type)]);

        return $this->out('Stock movements', [['created_at', 'When'], ['name', 'Item'], ['batch_number', 'Batch'], ['type', 'Type'], ['change', 'Change', 'number'], ['base_unit', 'Unit'], ['balance', 'Stock after', 'number'], ['invoice', 'Bill'], ['user', 'By'], ['note', 'Note']], $rows);
    }

    private function profitability(Carbon $from, Carbon $to): array
    {
        $rows = $this->soldLines($from, $to)->groupBy('name')->map(fn ($g, $name) => [
            'name' => $name, 'category' => $g->first()['category'], 'base_units' => $g->sum(fn ($l) => $l['base_quantity'] * ($l['quantity'] - $l['returned_quantity']) / max(1, $l['quantity'])),
            'net_sales' => round($g->sum('net_sales'), 2), 'cost' => round((float) $g->sum('cost'), 2), 'profit' => round((float) $g->sum('profit'), 2),
        ])->map(fn ($r) => $r + ['margin' => $r['net_sales'] > 0 ? round($r['profit'] / $r['net_sales'] * 100, 1) : null])->sortByDesc('profit')->values();

        return $this->out('Profit by item', [['name', 'Item'], ['category', 'Category'], ['base_units', 'Base units sold', 'number'], ['net_sales', 'Net sales', 'money'], ['cost', 'Cost', 'money'], ['profit', 'Gross profit', 'money'], ['margin', 'Margin %', 'number']], $rows, ['net_sales', 'cost', 'profit']);
    }

    private function suppliers(): array
    {
        $rows = Supplier::query()->orderBy('name')->get()->map(function (Supplier $s) {
            $purchases = DB::table('clinic_purchases')->where('supplier_id', $s->id)->whereNull('deleted_at');

            return [
                'name' => $s->name, 'phone' => $s->phone, 'opening_balance' => (float) $s->opening_balance, 'purchases' => round((float) (clone $purchases)->sum('total'), 2),
                'returns' => round((float) (clone $purchases)->sum('returned_amount'), 2),
                'paid' => round((float) DB::table('clinic_supplier_payments')->where('supplier_id', $s->id)->whereNull('deleted_at')->sum('amount'), 2), 'balance' => $s->balance(),
            ];
        });

        return $this->out('What is owed to suppliers', [['name', 'Supplier'], ['phone', 'Phone'], ['opening_balance', 'Opening', 'money'], ['purchases', 'Purchases', 'money'], ['returns', 'Returned', 'money'], ['paid', 'Paid', 'money'], ['balance', 'Owed', 'money']], $rows, ['purchases', 'returns', 'paid', 'balance']);
    }

    private function period(Carbon $from, Carbon $to, string $by): array
    {
        $rows = $this->soldLines($from, $to)->groupBy(fn ($l) => $by === 'day' ? $l['date'] : substr($l['date'], 0, 7))->map(fn ($g, $key) => [
            'period' => $key, 'bills' => $g->pluck('invoice')->unique()->count(), 'sales' => round($g->sum('sales'), 2), 'discount' => round($g->sum('discount'), 2),
            'tax' => round($g->sum('tax'), 2), 'returns' => round($g->sum('returns'), 2), 'net_sales' => round($g->sum('net_sales'), 2), 'cost' => round((float) $g->sum('cost'), 2),
            'profit' => round((float) $g->sum('profit'), 2),
        ])->sortKeys()->values();

        return $this->out($by === 'day' ? 'Pharmacy sales by day' : 'Pharmacy sales by month', [
            ['period', $by === 'day' ? 'Day' : 'Month'], ['bills', 'Bills', 'number'], ['sales', 'Charged', 'money'], ['discount', 'Discount', 'money'], ['tax', 'Tax', 'money'],
            ['returns', 'Returned', 'money'], ['net_sales', 'Net sales', 'money'], ['cost', 'Cost', 'money'], ['profit', 'Gross profit', 'money'],
        ], $rows, ['bills', 'sales', 'discount', 'tax', 'returns', 'net_sales', 'cost', 'profit']);
    }
}
