# POS desktop app

The POS runs in the browser for these tests (its Electron bridge has a
browser fallback for every call). No real payment is ever made: the till
records cash, card, bank transfer or online as the cashier chooses.

## Studio till — `tests/e2e/pos-studio.spec.js` (in order)

| ID | Case | Steps | Expected |
|---|---|---|---|
| POS-01 | Setup | Through the admin API: a product "E2E Serum" (Rs 1,500, 5 in stock) and a 10% coupon | Both created |
| POS-02 | Sign in | Till login | The sale screen; no layout fault |
| POS-03 | Search and cart | Search "gel manicure", add twice, one fewer; add a pedicure and remove it | Quantity 2 then 1; the pedicure gone |
| POS-04 | Stock limit | Products tab, the serum × 6 | Flagged: only 5 in stock; back to 2 clears it |
| POS-05 | Coupon and totals | Apply the coupon | 10% off the service only (not the product); total = subtotal − discount |
| POS-06 | Required details | Charge with no client or stylist | Refused with a message |
| POS-07 | Cash with change; double tap | Client, stylist, cash received above the total; double-click Charge | "Payment received"; receipt with client, items, coupon, change = received − total; Print button |
| POS-08 | One sale only | Read invoices for the client | Exactly one invoice (no duplicate from the double tap) |
| POS-09 | Payment and stock | Read the invoice's payments and the product | Payments add up to the total; stock 5 → 3 |
| POS-10 | Admin panel and refund | The invoice in Invoices; void it with a reason; void again | Listed; voided, payments refunded, stock back to 5, today's revenue down by the total; a second void is refused |

## Skin Clinic counter — `tests/e2e/pos-clinic.spec.js` (in order)

| ID | Case | Steps | Expected |
|---|---|---|---|
| POS-20 | Setup | Clinic admin creates a prescription medicine, 3 in stock | Created |
| POS-21 | Bill | Counter login → Skin Clinic tab; Carbon Laser; the medicine × 2; new patient from the till | Prescription confirmation asked |
| POS-22 | Prescription rule | Charge without ticking it | Charge disabled |
| POS-23 | Discount and part payment | Discount 400, pay 2,000 | Total 5,000; still due 3,000; "Bill saved"; receipt with patient, items and amounts, nothing medical |
| POS-24 | Collect the rest | Invoices → Collect; 3,500 then 3,000 | Over-payment refused; "Payment received" |
| POS-25 | Agreement | Read stock and invoice | Stock 3 → 1; total 5,000, discount 400, paid 5,000, status paid |

Cash register (day open, movements, close), offline sales and their sync,
appointments checkout and printing are covered by the POS's own tests
(`desktop-app/tests`, 86) and the API's (`CashRegisterTest`, `PosTest`,
`PosClinicCounterTest` and others).
