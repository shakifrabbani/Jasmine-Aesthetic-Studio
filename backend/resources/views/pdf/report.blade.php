<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <title>{{ $title }}</title>
    <style>
        body { font-family: DejaVu Sans, sans-serif; font-size: 11px; color: #1f2937; }
        h1 { font-size: 18px; color: #7a1628; margin: 0 0 4px; }
        .logo { width: 56px; height: 44px; margin-bottom: 4px; } /* the mark is 1.28 : 1 */
        .muted { color: #6b7280; margin: 0 0 16px; }
        table { width: 100%; border-collapse: collapse; }
        th, td { padding: 6px 8px; text-align: left; border-bottom: 1px solid #e5e7eb; }
        th { background: #f9fafb; font-size: 10px; text-transform: uppercase; color: #6b7280; }
        tr:nth-child(even) { background: #fafafa; }
    </style>
</head>
<body>
    @php($logo = \App\Support\Brand::logoDataUri())
    @if($logo)
        <img src="{{ $logo }}" alt="" class="logo">
    @endif
    <h1>{{ \App\Support\Brand::name() }}</h1>
    {{-- Reports are branch-scoped like everything else: say which branch(es) this covers. --}}
    <p class="muted">{{ $title }} — {{ app(\App\Support\BranchContext::class)->branch()?->name ?? 'All branches' }} — generated {{ now()->format('d M Y, H:i') }}</p>

    <table>
        <thead>
            <tr>
                @foreach($headers as $header)
                    <th>{{ $header }}</th>
                @endforeach
            </tr>
        </thead>
        <tbody>
            @foreach($rows as $row)
                <tr>
                    @foreach($row as $cell)
                        <td>{{ $cell }}</td>
                    @endforeach
                </tr>
            @endforeach
        </tbody>
    </table>
</body>
</html>
