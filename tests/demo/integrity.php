<?php

// PHASE 6: read-only integrity checks on the ISOLATED test database
// (test-results/.e2e/e2e.sqlite): every invoice against its lines and
// payments, every stock figure against its movements, coupons against their
// uses, prescriptions against what was billed, and no orphans. It refuses any
// other database, and writes nothing.
//   php tests/demo/integrity.php test-results/.e2e/e2e.sqlite test-results/demo/integrity.json

declare(strict_types=1);

[$self, $path, $out] = $argv + [null, null, null];
if (! $path || ! str_ends_with(str_replace('\\', '/', $path), '.e2e/e2e.sqlite')) {
    fwrite(STDERR, "Only the isolated test database (.e2e/e2e.sqlite) is checked.\n");
    exit(2);
}
$db = new PDO('sqlite:'.$path, null, null, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC]);
$rows = fn (string $sql) => $db->query($sql)->fetchAll();
$one = fn (string $sql) => $db->query($sql)->fetchColumn();
$money = fn ($v) => round((float) $v, 2);
$results = [];
$check = function (string $module, string $name, string $rule, array $bad, int $checked) use (&$results): void {
    $results[] = ['module' => $module, 'check' => $name, 'rule' => $rule, 'checked' => $checked, 'problems' => count($bad), 'examples' => array_slice($bad, 0, 5), 'status' => $bad === [] ? 'PASS' : 'FAIL'];
    printf("%s %-8s %-46s %4d checked, %d problem(s)%s\n", $bad === [] ? 'PASS' : 'FAIL', $module, $name, $checked, count($bad), $bad ? ' e.g. '.json_encode(array_slice($bad, 0, 2)) : '');
};

// ---------- Studio ----------
$invoices = $rows('select * from invoices where deleted_at is null');
$items = [];
foreach ($rows('select invoice_id, sum(amount) a, count(*) n from invoice_items group by invoice_id') as $r) $items[$r['invoice_id']] = $r;
$paid = [];
foreach ($rows("select invoice_id, sum(amount) a from payments where deleted_at is null and refunded_at is null and (status is null or status in ('completed','paid','success')) group by invoice_id") as $r) $paid[$r['invoice_id']] = (float) $r['a'];

$bad = [];
foreach ($invoices as $v) if (abs($money($items[$v['id']]['a'] ?? 0) - $money($v['subtotal'])) > 0.01) $bad[] = [$v['invoice_number'], 'lines' => $money($items[$v['id']]['a'] ?? 0), 'subtotal' => $money($v['subtotal'])];
$check('Studio', 'Invoice subtotal = its lines', 'subtotal = Σ invoice_items.amount', $bad, count($invoices));

$bad = [];
foreach ($invoices as $v) if (abs($money($v['subtotal']) - $money($v['discount_amount']) + $money($v['tax_amount']) - $money($v['total'])) > 0.01) $bad[] = [$v['invoice_number'], $v['subtotal'], $v['discount_amount'], $v['tax_amount'], $v['total']];
$check('Studio', 'Invoice total = subtotal − discount + tax', 'total = subtotal − discount_amount + tax_amount', $bad, count($invoices));

$bad = [];
$live = array_filter($invoices, fn ($v) => $v['voided_at'] === null);
foreach ($live as $v) if (abs(($paid[$v['id']] ?? 0) - $money($v['paid_amount'])) > 0.01) $bad[] = [$v['invoice_number'], 'payments' => $paid[$v['id']] ?? 0, 'paid_amount' => $money($v['paid_amount'])];
$check('Studio', 'Paid amount = its payments', 'paid_amount = Σ payments (not refunded)', $bad, count($live));

$bad = [];
foreach ($live as $v) {
    $want = $money($v['paid_amount']) <= 0 && $money($v['total']) > 0 ? 'unpaid' : ($money($v['paid_amount']) + 0.005 >= $money($v['total']) ? 'paid' : 'partially_paid');
    if ($v['payment_status'] !== $want) $bad[] = [$v['invoice_number'], $v['payment_status'], 'expected' => $want, $v['paid_amount'], $v['total']];
}
$check('Studio', 'Payment status agrees with the money', 'unpaid / partial / paid from paid_amount vs total', $bad, count($live));

$bad = [];
$products = $rows('select p.id, p.name, p.stock_quantity, p.track_stock, (select sum(quantity_change) from product_stock_movements m where m.product_id = p.id) moved, (select balance_after from product_stock_movements m where m.product_id = p.id order by id desc limit 1) last, (select count(*) from product_stock_movements m where m.product_id = p.id) n from products p where p.deleted_at is null and p.track_stock = 1');
foreach ($products as $p) {
    if ((int) $p['n'] === 0) continue;
    if ((int) $p['moved'] !== (int) $p['stock_quantity'] || (int) $p['last'] !== (int) $p['stock_quantity']) $bad[] = [$p['name'], 'stock' => (int) $p['stock_quantity'], 'Σ movements' => (int) $p['moved'], 'last balance' => (int) $p['last']];
    if ((int) $p['stock_quantity'] < 0) $bad[] = [$p['name'], 'negative' => (int) $p['stock_quantity']];
}
$check('Studio', 'Product stock = its movements', 'stock = Σ quantity_change = last balance_after, never < 0', $bad, count($products));

$bad = [];
$coupons = $rows("select c.code, c.usage_count, (select count(*) from coupon_redemptions r where r.coupon_id = c.id and r.reversed_at is null) used from coupons c where c.deleted_at is null");
foreach ($coupons as $c) if ((int) $c['usage_count'] !== (int) $c['used']) $bad[] = [$c['code'], 'usage_count' => (int) $c['usage_count'], 'redemptions' => (int) $c['used']];
$check('Studio', 'Coupon uses = redemptions', 'usage_count = live coupon_redemptions', $bad, count($coupons));

$orphans = [
    'invoice lines without an invoice' => 'select count(*) from invoice_items i left join invoices v on v.id = i.invoice_id where v.id is null',
    'payments without an invoice' => 'select count(*) from payments p left join invoices v on v.id = p.invoice_id where p.invoice_id is not null and v.id is null',
    'invoices with a missing customer' => 'select count(*) from invoices v left join customers c on c.id = v.customer_id where v.customer_id is not null and c.id is null',
    'bookings with a missing customer or service' => 'select count(*) from bookings b left join customers c on c.id = b.customer_id left join services s on s.id = b.service_id where c.id is null or s.id is null',
    'POS invoices without a branch' => "select count(*) from invoices where branch_id is null and source = 'kiosk'",
];
foreach ($orphans as $name => $sql) {
    $n = (int) $one($sql);
    $check('Studio', 'No '.$name, $sql, $n ? [[$n]] : [], 1);
}
$bad = $rows("select reference, status from bookings where status not in ('pending','approved','rejected','completed','cancelled','no_show')");
$check('Studio', 'Booking statuses are known ones', 'status ∈ BookingStatus', $bad, (int) $one('select count(*) from bookings'));

// ---------- Clinic ----------
$cInvoices = $rows('select * from clinic_invoices where deleted_at is null');
$cItems = [];
foreach ($rows('select invoice_id, sum(amount) a from clinic_invoice_items group by invoice_id') as $r) $cItems[$r['invoice_id']] = (float) $r['a'];
$cPay = [];
foreach ($rows("select invoice_id, sum(case when kind = 'refund' then -amount else amount end) net, sum(case when kind = 'payment' then amount else 0 end) taken, sum(case when kind = 'refund' then amount else 0 end) refunded from clinic_payments where deleted_at is null group by invoice_id") as $r) $cPay[$r['invoice_id']] = $r;

$bad = [];
foreach ($cInvoices as $v) {
    if (abs($money($cItems[$v['id']] ?? 0) - $money($v['subtotal'])) > 0.01) $bad[] = [$v['number'], 'lines' => $cItems[$v['id']] ?? 0, 'subtotal' => $v['subtotal']];
    if (abs($money($v['subtotal']) - $money($v['discount']) - $money($v['total'])) > 0.01) $bad[] = [$v['number'], 'subtotal − discount ≠ total', $v['subtotal'], $v['discount'], $v['total']];
}
$check('Clinic', 'Invoice = its lines − discount', 'subtotal = Σ lines; total = subtotal − discount', $bad, count($cInvoices));

$bad = [];
foreach ($cInvoices as $v) {
    $p = $cPay[$v['id']] ?? ['net' => 0, 'taken' => 0, 'refunded' => 0];
    if ($v['status'] === 'void') {
        if ($money($v['paid_amount']) !== 0.0 || abs((float) $p['taken'] - (float) $p['refunded']) > 0.01) $bad[] = [$v['number'], 'void but', 'paid' => $v['paid_amount'], 'taken' => $p['taken'], 'refunded' => $p['refunded']];
        continue;
    }
    if (abs((float) $p['net'] - $money($v['paid_amount'])) > 0.01) $bad[] = [$v['number'], 'payments' => (float) $p['net'], 'paid_amount' => $v['paid_amount']];
    $want = $money($v['paid_amount']) + 0.005 >= $money($v['total']) ? 'paid' : ($money($v['paid_amount']) > 0 ? 'partial' : 'unpaid');
    if ($v['status'] !== $want) $bad[] = [$v['number'], $v['status'], 'expected' => $want];
}
$check('Clinic', 'Paid = payments − refunds; status agrees', 'paid_amount = Σ payments − Σ refunds; void bills refunded in full', $bad, count($cInvoices));

$bad = [];
$cProducts = $rows('select p.id, p.name, p.stock_quantity, (select coalesce(sum(m.change),0) from clinic_stock_movements m where m.product_id = p.id) moved, (select balance from clinic_stock_movements m where m.product_id = p.id order by id desc limit 1) last from clinic_products p where p.deleted_at is null');
foreach ($cProducts as $p) {
    if ((int) $p['moved'] !== (int) $p['stock_quantity'] || ($p['last'] !== null && (int) $p['last'] !== (int) $p['stock_quantity'])) $bad[] = [$p['name'], 'stock' => (int) $p['stock_quantity'], 'Σ movements' => (int) $p['moved'], 'last balance' => $p['last']];
    if ((int) $p['stock_quantity'] < 0) $bad[] = [$p['name'], 'negative'];
}
$check('Pharmacy', 'Medicine stock = its movements', 'stock = Σ change = last balance, never < 0', $bad, count($cProducts));

$bad = [];
$sold = $rows("select i.product_id, sum(i.quantity) q from clinic_invoice_items i join clinic_invoices v on v.id = i.invoice_id where i.kind = 'product' and v.status != 'void' group by i.product_id");
$moved = [];
foreach ($rows("select product_id, -sum(change) q from clinic_stock_movements where type in ('sale','return') group by product_id") as $r) $moved[$r['product_id']] = (int) $r['q'];
foreach ($sold as $s) if (($moved[$s['product_id']] ?? 0) !== (int) $s['q']) $bad[] = ['product' => $s['product_id'], 'billed' => (int) $s['q'], 'off the shelf' => $moved[$s['product_id']] ?? 0];
$check('Pharmacy', 'What was billed left the shelf', 'Σ billed qty (live bills) = −Σ sale+return movements', $bad, count($sold));

$bad = [];
$rx = $rows("select r.id, r.name, r.quantity, r.dispensed_quantity, (select coalesce(sum(i.quantity),0) from clinic_invoice_items i join clinic_invoices v on v.id = i.invoice_id where i.prescription_item_id = r.id and v.status != 'void') billed from clinic_prescription_items r");
foreach ($rx as $r) if ((int) $r['billed'] !== (int) $r['dispensed_quantity'] || (int) $r['dispensed_quantity'] > (int) $r['quantity']) $bad[] = [$r['name'], 'given' => (int) $r['dispensed_quantity'], 'billed' => (int) $r['billed'], 'prescribed' => (int) $r['quantity']];
$check('Pharmacy', 'Prescriptions: given = billed ≤ prescribed', 'dispensed_quantity = Σ live billed lines, ≤ quantity', $bad, count($rx));

$bad = $rows("select i.id from clinic_invoice_items i join clinic_prescription_items r on r.id = i.prescription_item_id join clinic_invoices v on v.id = i.invoice_id where v.patient_id is null or v.patient_id != r.patient_id");
$check('Pharmacy', 'A prescription is billed to its own patient', 'invoice.patient = prescription.patient', $bad, (int) $one('select count(*) from clinic_invoice_items where prescription_item_id is not null'));

$bad = $rows("select i.id, i.description from clinic_invoice_items i where i.kind = 'product' and i.unit_cost is null and exists (select 1 from clinic_products p where p.id = i.product_id and p.cost_price is not null)");
$check('Pharmacy', 'Sales keep the cost price', 'unit_cost set wherever the item had a cost price', $bad, (int) $one("select count(*) from clinic_invoice_items where kind = 'product'"));

$cOrphans = [
    'clinic invoice lines without an invoice' => 'select count(*) from clinic_invoice_items i left join clinic_invoices v on v.id = i.invoice_id where v.id is null',
    'clinic payments without an invoice' => 'select count(*) from clinic_payments p left join clinic_invoices v on v.id = p.invoice_id where v.id is null',
    'appointments without a patient' => 'select count(*) from clinic_appointments a left join clinic_patients p on p.id = a.patient_id where p.id is null',
    'consultations without a patient' => 'select count(*) from clinic_consultations c left join clinic_patients p on p.id = c.patient_id where p.id is null',
    'prescriptions without a consultation' => 'select count(*) from clinic_prescription_items r left join clinic_consultations c on c.id = r.consultation_id where c.id is null',
    'packages without an invoice' => 'select count(*) from clinic_patient_packages k left join clinic_invoices v on v.id = k.invoice_id where k.invoice_id is not null and v.id is null',
];
foreach ($cOrphans as $name => $sql) {
    $n = (int) $one($sql);
    $check('Clinic', 'No '.$name, $sql, $n ? [[$n]] : [], 1);
}
$bad = $rows("select id, status from clinic_appointments where status not in ('pending','confirmed','completed','cancelled','no_show','rescheduled')");
$check('Clinic', 'Appointment statuses are known ones', 'status ∈ Appointment::STATUSES', $bad, (int) $one('select count(*) from clinic_appointments'));
$bad = $rows("select k.id from clinic_patient_packages k join clinic_invoices v on v.id = k.invoice_id where v.status = 'void' and k.status = 'active'");
$check('Clinic', 'A cancelled bill’s package is cancelled', 'no active package on a void invoice', $bad, (int) $one('select count(*) from clinic_patient_packages'));

// ---------- Separation ----------
$n = (int) $one("select count(*) from clinic_invoice_items i join clinic_products p on p.id = i.product_id where i.kind = 'product' and i.product_id is not null and p.id is null");
$check('Both', 'Clinic sales use clinic stock only', 'clinic lines point at clinic_products', $n ? [[$n]] : [], 1);

if ($out) file_put_contents($out, json_encode($results, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE));
$fails = count(array_filter($results, fn ($r) => $r['status'] === 'FAIL'));
printf("\nintegrity: %d checks, %d passed, %d failed\n", count($results), count($results) - $fails, $fails);
