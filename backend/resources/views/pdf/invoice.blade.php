<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <title>Invoice {{ $invoice->invoice_number }}</title>
    <style>
        body { font-family: DejaVu Sans, sans-serif; font-size: 12px; color: #1f2937; }
        .header { display: flex; justify-content: space-between; margin-bottom: 24px; }
        h1 { font-size: 20px; color: #e6007e; margin: 0 0 4px; }
        .logo { width: 78px; height: 78px; margin-bottom: 6px; }
        .muted { color: #6b7280; }
        table { width: 100%; border-collapse: collapse; margin-top: 16px; }
        th, td { padding: 8px; text-align: left; border-bottom: 1px solid #e5e7eb; }
        th { background: #f9fafb; font-size: 11px; text-transform: uppercase; color: #6b7280; }
        .text-right { text-align: right; }
        .totals { width: 260px; margin-left: auto; margin-top: 16px; }
        .totals td { border: none; padding: 4px 8px; }
        .totals .grand { font-size: 14px; font-weight: bold; border-top: 2px solid #1f2937; }
        .badge { display: inline-block; padding: 2px 10px; border-radius: 10px; background: #f3f4f6; font-size: 11px; }
    </style>
</head>
<body>
    <div class="header">
        <div>
            @php($logo = \App\Support\Brand::logoDataUri())
            @if($logo)
                <img src="{{ $logo }}" alt="" class="logo">
            @endif
            <h1>{{ \App\Support\Brand::name() }}</h1>
            @if($invoice->branch)
                <p class="muted">{{ $invoice->branch->name }}@if(\App\Support\Brand::branchLocation($invoice->branch)) · {{ \App\Support\Brand::branchLocation($invoice->branch) }}@endif</p>
            @endif
            <p class="muted">Invoice {{ $invoice->invoice_number }}</p>
        </div>
        <div class="text-right">
            <p><strong>Issue date:</strong> {{ $invoice->issue_date?->format('d M Y') }}</p>
            @if($invoice->due_date)
                <p><strong>Due date:</strong> {{ $invoice->due_date->format('d M Y') }}</p>
            @endif
            <span class="badge">{{ $invoice->payment_status->label() }}</span>
        </div>
    </div>

    <p><strong>Bill to:</strong><br>
        {{ $invoice->customer->name }}<br>
        {{ $invoice->customer->phone }}<br>
        @if($invoice->customer->email) {{ $invoice->customer->email }} @endif
    </p>

    <table>
        <thead>
            <tr>
                <th>Description</th>
                <th class="text-right">Qty</th>
                <th class="text-right">Unit Price</th>
                <th class="text-right">Amount</th>
            </tr>
        </thead>
        <tbody>
            @foreach($invoice->items as $item)
                <tr>
                    <td>{{ $item->description }}</td>
                    <td class="text-right">{{ $item->quantity }}</td>
                    <td class="text-right">{{ number_format((float) $item->unit_price, 2) }}</td>
                    <td class="text-right">{{ number_format((float) $item->amount, 2) }}</td>
                </tr>
            @endforeach
        </tbody>
    </table>

    <table class="totals">
        @php($currency = \App\Support\Money::currency())
        <tr><td>Subtotal</td><td class="text-right">{{ $currency }} {{ number_format((float) $invoice->subtotal, 2) }}</td></tr>
        <tr><td>Discount</td><td class="text-right">-{{ $currency }} {{ number_format((float) $invoice->discount_amount, 2) }}</td></tr>
        <tr><td>Tax</td><td class="text-right">{{ $currency }} {{ number_format((float) $invoice->tax_amount, 2) }}</td></tr>
        <tr class="grand"><td>Total</td><td class="text-right">{{ $currency }} {{ number_format((float) $invoice->total, 2) }}</td></tr>
        <tr><td>Paid</td><td class="text-right">{{ $currency }} {{ number_format((float) $invoice->paid_amount, 2) }}</td></tr>
        <tr><td>Remaining</td><td class="text-right">{{ $currency }} {{ number_format($invoice->remainingAmount(), 2) }}</td></tr>
    </table>

    @if($invoice->notes)
        <p style="margin-top: 24px;"><strong>Notes:</strong><br>{{ $invoice->notes }}</p>
    @endif
</body>
</html>
