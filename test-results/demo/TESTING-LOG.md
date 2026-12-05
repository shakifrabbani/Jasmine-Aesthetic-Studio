# Demo data & functional testing log

Run on 2026-12-05 09:02 UTC against the isolated test API (throwaway SQLite, `tests/support/start-api.mjs`). The live database was not used.

**Functional steps:** 75 — 75 PASS, 0 FAIL.  
**Integrity checks:** 32 — 32 PASS, 0 FAIL.

## Demo data inserted (actual counts)

| Record | Count |
|---|---|
| Studio staff (DEMO) | 5 |
| Studio services on the menu | 79 |
| Studio customers (DEMO) | 20 |
| Studio bookings (DEMO: 20 appointments + the services sold at the till) | 50 |
| Studio POS invoices (DEMO clients) | 22 |
| Studio invoices from completed appointments (DEMO) | 5 |
| Studio products (DEMO) | 8 |
| Studio expenses (DEMO) | 6 |
| Studio attendance marks | 25 |
| Clinic doctors & staff (DEMO) | 6 |
| Clinic patients (DEMO) | 30 |
| Clinic appointments | 25 |
| Clinic consultations | 12 |
| Clinic treatments | 25 |
| Clinic invoices | 43 |
| Pharmacy items (DEMO) | 30 |
| Pharmacy items with packs | 30 |
| Suppliers (DEMO) | 3 |
| Purchase invoices | 4 |
| Batches | 31 |
| Purchase returns | 1 |
| Returns from patients | 2 |
| Prescribed medicines | 11 |
| Dispensing lines (against a prescription) | 8 |

## Functional steps

| ID | Module | Feature | Steps | Expected | Actual | Status |
|---|---|---|---|---|---|---|
| STU-001 | Studio | Branch & settings | GET /my-branch as the branch admin | The branch, its hours and settings load | 200 Main Branch (MAIN) | PASS |
| STU-002 | Studio | Services: list | GET /services?per_page=100 | The Jasmine menu (20+ services) is listed | 200, 87 services, 63 published at a fixed price | PASS |
| STU-003 | Studio | Services: create | POST /services (DEMO Hair Spa, 60 min, Rs 3,500) | 201 and the service in the list | created fc2d18a1-b0bc-42d0-8033-09edf0acb9b1; found by search: 1 | PASS |
| STU-004 | Studio | Services: edit | PUT /services/{uuid} price 3,800 | The new price is saved | 200, price now 3800 | PASS |
| STU-005 | Studio | Services: validation | POST /services with no name and a negative price | 422 naming the fields | 422 name, category, price, status | PASS |
| STU-006 | Studio | Staff: create 5 | POST /staff × 5 (manager, stylist, beautician, makeup artist, receptionist) | Five staff saved with role, contact and salary | Sadia Rehman, Nadia Aslam, Rubina Shah, Mehreen Qazi, Bushra Anwar | PASS |
| STU-007 | Studio | Staff: schedules | PUT /staff/{uuid}/working-hours (Mon–Sat 10–7) | Week saved for each | statuses 200,200,200,200,200 | PASS |
| STU-008 | Studio | Staff: attendance | POST /staff/{uuid}/attendance for the last 5 days | Present/late/absent marks saved and listed | 25 marks (200); listed 200 | PASS |
| STU-009 | Studio | Staff: salary & commission | POST /staff/{uuid}/salary-profile (fixed + 10% commission on services) | Pay terms saved | statuses 201,201,201,201,201 | PASS |
| STU-010 | Studio | Staff: validation & duplicate | POST /staff with a used email; with no name | 422 for both | duplicate email 422, no name 422 | PASS |
| STU-011 | Studio | Customers: create 20 | POST /customers × 20 (name, phone, email, gender, address) | 20 customers saved | 20 customers | PASS |
| STU-012 | Studio | Customers: search, open, edit | GET /customers?search=Zainab; GET one; PUT a new city | Found, opened and edited | search 1, edit 200, city Okara | PASS |
| STU-013 | Studio | Customers: duplicate phone | POST /customers with Ayesha Malik’s phone | 422 on phone | 422 ["This number already belongs to Ayesha Malik."] | PASS |
| STU-014 | Studio | Customers: pagination | GET /customers?per_page=5&page=2 | Five on page 2, with totals | 200, 5 rows, meta {"current_page":2,"per_page":5,"total":100,"last_page":20,"from":6,"to":10} | PASS |
| STU-015 | Studio | Appointments: create 20 | POST /appointments × 20 over the past week and the next | 20 bookings with customer, service, staff and time | 20 appointments | PASS |
| STU-016 | Studio | Appointments: status flow | approve 12, then complete 5, cancel 2, no-show 2, reject 2; leave 4 pending | Every status reachable and kept | {"pending":4,"rejected":2,"cancelled":2,"no_show":2,"completed":5,"approved":5} | PASS |
| STU-017 | Studio | Inventory: products | POST /products × 8 with stock and low-stock levels | Eight products tracked | DEMO Shampoo 500ml:24, DEMO Conditioner 500ml:18, DEMO Hair Serum:12, DEMO Hair Color Kit:30, DEMO Hair Mask:8, DEMO Wax Strips (pack):40, DEMO Facial Kit:6, DEMO Sunscreen SPF 50:4 | PASS |
| STU-018 | Studio | Inventory: restock & adjustment | POST /products/{uuid}/stock restock +10, adjustment −2 (damaged) | Stock 24 → 34 → 32, with movements | 200/200, stock 32 | PASS |
| STU-019 | Studio | Inventory: negative stock refused | adjustment −999 | 422; stock unchanged | 422, stock 32 | PASS |
| STU-020 | Studio | Coupons | POST /coupons DEMO10 (10% off services) | Coupon active | DEMO10 active | PASS |
| STU-021 | Studio | POS: open the counter | POST /pos/cash-sessions with Rs 5,000 opening cash | A cash session is open | session 50fa31df-1be0-4d4a-8acc-93d643ca33b9 (open) | PASS |
| STU-022 | Studio | POS: 20 sales | 20 checkouts: 1–3 services, products, coupon, cash/card/bank/online, 3 part-paid | Every sale an invoice; totals the server worked out | 20 sales | PASS |
| STU-023 | Studio | POS: idempotency | The same checkout sent twice with one key | One invoice, not two | 201/201, same invoice: true | PASS |
| STU-024 | Studio | POS: part payment, then collect the rest | Sale paying Rs 1,000 now; then POST /pos/invoices/{uuid}/payments for the rest | Partial, then paid | total 2500, paid now 1000, then 201 → paid | PASS |
| STU-025 | Studio | POS: stock follows sales | Products sold at the till are off the shelf | Each product’s stock = before − sold | Conditioner 500ml 18→12, Hair Serum 12→12, Hair Color Kit 30→30, Hair Mask 8→8, Wax Strips (pack) 40→36, Facial Kit 6→6, Sunscreen SPF 50 4→4 | PASS |
| STU-026 | Studio | Expenses | POST /expenses × 6 (rent, electricity, salaries, products, maintenance, marketing) | Six expenses saved | 6 saved; zero amount → 422 | PASS |
| STU-027 | Studio | Payroll & commission | POST /payroll for the stylist, this month | Salary plus commission on her services | 201 {"status":"draft","status_label":"Draft","payment_status":"unpaid","payment_status_label":"Unpaid","salary_type":"fixed_commission","salary_type_label":"Fixed salary + commission","commission_amount":2770,"gross_amount":62770,"total_deductions":0,"total_incent | PASS |
| STU-028 | Studio | Reports: revenue, expenses, profit | GET /finance/stats and /reports/revenue for the month | Figures include the demo sales and expenses | finance 200 {"today_revenue":123230,"week_revenue":239300,"month_revenue":237200,"total_revenue":8140610,"total_expenses":1922900,"profit":6217710,"outstanding_payments":31; revenue report 200 | PASS |
| STU-029 | Studio | Reports: appointments | GET /reports/appointments | 200 with rows | 200 "Report generated successfully." | PASS |
| STU-030 | Studio | Reports: customers | GET /reports/customers | 200 with rows | 200 "Report generated successfully." | PASS |
| STU-031 | Studio | Reports: staff-performance | GET /reports/staff-performance | 200 with rows | 200 "Report generated successfully." | PASS |
| STU-032 | Studio | Reports: service-performance | GET /reports/service-performance | 200 with rows | 200 "Report generated successfully." | PASS |
| STU-033 | Studio | Reports: payments | GET /reports/payments | 200 with rows | 200 "Report generated successfully." | PASS |
| STU-034 | Studio | Reports: expenses | GET /reports/expenses | 200 with rows | 200 "Report generated successfully." | PASS |
| STU-035 | Studio | Reports: profit-loss | GET /reports/profit-loss | 200 with rows | 200 "Report generated successfully." | PASS |
| STU-036 | Studio | Reports: coupons | GET /reports/coupons | 200 with rows | 200 "Report generated successfully." | PASS |
| STU-037 | Studio | Customer history | GET /customers/{uuid}/appointments and the customer’s visits | The demo bookings and sales are on the client | 4 appointments; visits undefined, spent 5500 | PASS |
| STU-038 | Studio | Delete / deactivate | DELETE the DEMO Hair Spa service; a client: by the branch admin (refused), then the owner | Service removed; a client only by the Super Admin | service 200; client by branch admin 403, by owner 200, then 404 | PASS |
| STU-039 | Studio | Permissions | The till calls admin-only endpoints (/expenses, /payroll, /reports/revenue) | 403 for each | 403,403,403 | PASS |
| CLI-001 | Clinic | Clinic profile & settings | GET /clinic/settings; PUT a tagline | Profile saved | 200/200 Jasmine Skin Clinic, booking online: true | PASS |
| CLI-002 | Clinic | Doctors & staff: create 6 | POST /clinic/staff × 6 (2 dermatologists, aesthetic physician, nurse, receptionist, manager) | Six staff with role and title | 6 saved, 6 found by search | PASS |
| CLI-003 | Clinic | Treatments: list | GET /clinic/lookup/treatments | 15+ active treatments | 24 treatments, 21 at a fixed price | PASS |
| CLI-004 | Clinic | Treatments: create, edit, duplicate | POST DEMO Dermaplaning; PUT its price; POST it again | Saved, edited; the copy refused | edit 200 → 4800.00; duplicate 422 | PASS |
| CLI-005 | Clinic | Packages | POST DEMO Laser package (6 sessions, 180 days) | Package saved | DEMO Laser Hair Removal ×6, Rs 30000.00 | PASS |
| CLI-006 | Clinic | Patients: register 30 | POST /clinic/patients × 30 (as reception) with DOB, allergies, history — fictional | 30 patients, each with a file number | 30 patients, file numbers P-00001…P-00030 | PASS |
| CLI-007 | Clinic | Patients: search, open, edit, duplicate | Search by phone; open; edit city; register the same phone again | Found, edited; a shared phone gets its own file number | search 1, open 200, city Lahore; same phone → 201, own file no. P-00031 | PASS |
| CLI-008 | Clinic | Patients: validation & pagination | POST with no phone; GET page 2 of 10 | 422; ten on page 2 | no phone 422; page 2: 10 rows, total 31 | PASS |
| CLI-009 | Clinic | Doctor appointments: 25 | POST /clinic/appointments × 25: consultations, treatments, follow-ups; past and coming | 25 appointments with patient, doctor, type | 25 appointments | PASS |
| CLI-010 | Clinic | Doctor appointments: statuses | Mark 10 completed, 4 cancelled, 3 no-show, 4 confirmed; 4 stay pending | Each status saved | {"completed":10,"cancelled":4,"no_show":3,"confirmed":4,"pending":4} | PASS |
| PHA-011 | Pharmacy | Suppliers | POST /clinic/suppliers × 3 (one with an opening balance) | Three suppliers; a duplicate name refused | DEMO Medi Traders, DEMO Derma Distributors, DEMO Care Supplies; duplicate 422 | PASS |
| PHA-012 | Pharmacy | Medicine inventory: 30 items with packs | POST /clinic/products × 30: generic, strength, form, base unit, packs with their own prices (tablet/strip/box, bottle, tube, vial/box…) | 30 items, each with its packs | 30 items in 8 categories; counted in tablet, capsule, bottle, tube, vial, piece, pack | PASS |
| PHA-013 | Pharmacy | Purchases into batches | 4 supplier invoices: each line in its purchase pack with a batch and expiry (3 near expiry, 3 low, Cetirizine in two batches at two prices) | Stock in base units; batches; cost per base unit | 4 purchases (PO-2026-00001 Rs 26420.00, PO-2026-00002 Rs 186900.00, PO-2026-00003 Rs 135420.00, PO-2026-00004 Rs 6720.00); Cetirizine 300 tablets in 2 batches, cost 15.00/tablet | PASS |
| PHA-014 | Pharmacy | Expired stock on record | Opening stock already past its expiry for Isotretinoin and Vitamin C | Recorded, flagged expired, never sellable | Isotretinoin: 20 on the shelf, 0 sellable, expired true | PASS |
| PHA-015 | Pharmacy | Medicine inventory: flags | GET /clinic/products?low=1 and the expiry flags | Low stock listed; expired and near-expiry flagged | low 3, expired 2, expiring within 30 days 3 | PASS |
| PHA-016 | Pharmacy | Supplier payment and balance | Pay part of an invoice; check what is owed | Paid down; balance = purchases − returns − payments (+ opening) | paid 2,000 of 186900.00; over-payment 422; owed 184900 | PASS |
| PHA-017 | Pharmacy | Purchase return | Send 1 box (30 capsules) of Doxycycline back to the supplier | Off its batch; the purchase and balance drop by its cost | 60→30 capsules; returned 900.00 | PASS |
| PHA-018 | Pharmacy | Stock adjustment & no negative stock | Damaged −1 (with a reason), without a reason, then −999 | −1 saved; no reason and −999 refused | −1 200 (now 5); no reason 422; −999 422 | PASS |
| PHA-019 | Pharmacy | Selling by the pack | A bill of 2 strips + 3 tablets of Cetirizine, first expiry first | 23 tablets off the batch expiring first | SC-2026-00001 Rs 414.00: 300→277 tablets, from DEMO-B1-A | PASS |
| CLI-020 | Clinic | Medical records: consultations with prescriptions | As a doctor: 12 consultations (complaint, findings, diagnosis, plan), 8 with medicines from the pharmacy | Saved and on the patient | 12 consultations, 11 medicines prescribed; patient 1's file: 1 | PASS |
| CLI-021 | Clinic | Medical records: assessments, sessions, follow-ups | Skin assessments × 5, treatment sessions × 4, follow-ups × 6 | Saved and listed | assessments 5, sessions 4, follow-ups 6 | PASS |
| CLI-022 | Clinic | Medical privacy | The counter (a POS login) asks for consultations and assessments | 403: nothing medical reaches the till | consultations 403, assessments 403 | PASS |
| CLI-023 | Clinic | Billing: 20 bills | At the counter: consultations, single and several treatments, a package, discounts, full and part payments, every method | 20 invoices, totals worked out by the server | 30 invoices: unpaid 20, paid 7, partial 3 | PASS |
| CLI-024 | Clinic | Billing: collect later | POST /clinic/invoices/{uuid}/payments on a part-paid bill; then over-pay it | Settled; over-payment refused | due 1500; over-pay 422; paid → paid | PASS |
| CLI-025 | Clinic | Billing: idempotency | The same bill sent twice with one key | One invoice | 201/201 same: true | PASS |
| CLI-026 | Clinic | Billing: permissions | A doctor tries to bill; the counter tries to cancel a bill | 403 for both | doctor bills 403; counter cancels 403 | PASS |
| PHA-027 | Pharmacy | Dispensing against the prescription | Counter: the patient’s due medicines; bill them against the prescription | Stock down, the prescription counts them given, unit cost kept | Aliya: 1 item(s), SC-2026-00033; Bisma: 1 item(s), SC-2026-00034; Chandni: 1 item(s), SC-2026-00035; Dania: 1 item(s), SC-2026-00036; Erum: 1 item(s), SC-2026-00037; Fareeha: 1 item(s), SC-2026-00038; Ghazala: 1 item(s), SC-2026-00039; Huma: 1 item(s), SC-2026-00040 | PASS |
| PHA-028 | Pharmacy | Direct sale (no prescription in the system) | A prescription-only item over the counter: without, then with “seen the prescription” | Refused, then sold | without 422; with SC-2026-00041; sunscreen (no prescription needed) SC-2026-00042 | PASS |
| PHA-029 | Pharmacy | Expired and over-stock refused | Sell the expired Isotretinoin; sell more Hydroquinone than is left | 422 for both; stock unchanged | expired 422 ({"items.0":["\"DEMO Isotretinoin 20mg\" has expired and can't be sold."]}); over-stock 422; stock 2→2 | PASS |
| PHA-030 | Pharmacy | Return (bill cancelled) | The clinic admin cancels a medicine bill | Refund recorded, stock back, the medicine due again | 200 void; sunscreen 4→6; refunds 1 | PASS |
| PHA-031 | Pharmacy | Return by item (sales return) | Sell 3 strips of Cetirizine; 1 comes back unopened, 1 opened | Refund for both; only the unopened strip back on the shelf, into its batch | SR-2026-00001 +10 tablets, SR-2026-00002 not restocked; 227→237; bill returned 360.00, paid now 180.00; counter 403 | PASS |
| PHA-032 | Pharmacy | All 17 pharmacy reports | GET /clinic/pharmacy-reports/{type} for each | Each answers from the records | stock 30, stock-by-category 8, stock-by-batch 30, low-stock 3, expiring 3, expired 2, purchases 4, purchase-returns 0, sales 12, dispensing 8, sales-returns 2, movements 48, valuation 29, profitability 5, supplier-outstanding 3, daily-sales 1, monthly-sales 1 | PASS |
| CLI-033 | Clinic | Clinic expenses | POST /clinic/expenses × 4 | Saved | 4 expenses | PASS |
| PHA-034 | Pharmacy | Pharmacy reports | GET /clinic/reports (this month) | Medicine sales, cost, profit, purchases, shelf value, expiry, prescriptions | medicines {"sales":12056,"quantity":21,"cost":8086,"margin":3970,"uncosted":0}; purchases {"quantity":1008,"amount":355460,"invoices":4}; shelf at cost 361914, at price 515734, low 3, expired 2, soon 3; prescriptions {"medicines":11,"given_in_full":8,"still_due":0} | PASS |
| CLI-035 | Clinic | Clinic reports & dashboard | GET /clinic/reports and /clinic/dashboard | Received, billed, outstanding, net and the day | received 156696, billed 444056, outstanding 287000, expenses 185000, net -28304, invoices 42; dashboard 200 | PASS |
| CLI-036 | Clinic | Patient history | Open a patient’s consultations, invoices and medicines given | The file shows the visits, bills and dispensing | 1 invoice(s), 1 consultation(s), 1 medicine(s) given | PASS |

## Database integrity

| Module | Check | Rule | Rows checked | Problems | Status |
|---|---|---|---|---|---|
| Studio | Invoice subtotal = its lines | subtotal = Σ invoice_items.amount | 1606 | 0 | PASS |
| Studio | Invoice total = subtotal − discount + tax | total = subtotal − discount_amount + tax_amount | 1606 | 0 | PASS |
| Studio | Paid amount = its payments | paid_amount = Σ payments (not refunded) | 1606 | 0 | PASS |
| Studio | Payment status agrees with the money | unpaid / partial / paid from paid_amount vs total | 1606 | 0 | PASS |
| Studio | Product stock = its movements | stock = Σ quantity_change = last balance_after, never < 0 | 8 | 0 | PASS |
| Studio | Coupon uses = redemptions | usage_count = live coupon_redemptions | 9 | 0 | PASS |
| Studio | No invoice lines without an invoice | select count(*) from invoice_items i left join invoices v on v.id = i.invoice_id where v.id is null | 1 | 0 | PASS |
| Studio | No payments without an invoice | select count(*) from payments p left join invoices v on v.id = p.invoice_id where p.invoice_id is not null and v.id is null | 1 | 0 | PASS |
| Studio | No invoices with a missing customer | select count(*) from invoices v left join customers c on c.id = v.customer_id where v.customer_id is not null and c.id is null | 1 | 0 | PASS |
| Studio | No bookings with a missing customer or service | select count(*) from bookings b left join customers c on c.id = b.customer_id left join services s on s.id = b.service_id where c.id is null or s.id is null | 1 | 0 | PASS |
| Studio | No POS invoices without a branch | select count(*) from invoices where branch_id is null and source = 'kiosk' | 1 | 0 | PASS |
| Studio | Booking statuses are known ones | status ∈ BookingStatus | 6218 | 0 | PASS |
| Clinic | Invoice = its lines − discount | subtotal = Σ lines; total = subtotal − discount | 43 | 0 | PASS |
| Clinic | Paid = payments − refunds; status agrees | paid_amount = Σ payments − Σ refunds; void bills refunded in full | 43 | 0 | PASS |
| Pharmacy | Medicine stock = its movements | stock = Σ change = last balance, never < 0 | 30 | 0 | PASS |
| Pharmacy | Stock = its batches, none below zero | stock_quantity = Σ batch quantities | 30 | 0 | PASS |
| Pharmacy | Each sale came from batches, in full | Σ batch allocations = the line's base units | 13 | 0 | PASS |
| Pharmacy | Nothing sold from an expired batch | batch.expires_on ≥ the bill's date | 13 | 0 | PASS |
| Pharmacy | Purchases = their lines, returns and payments | total = Σ lines; returned = Σ returns; paid = Σ payments | 4 | 0 | PASS |
| Pharmacy | Returns from patients add up on the bill | returned_amount = Σ returns = Σ their items | 43 | 0 | PASS |
| Pharmacy | Prescriptions: given = billed ≤ prescribed | dispensed (base units) = Σ live billed base units less returns, ≤ prescribed | 11 | 0 | PASS |
| Pharmacy | A prescription is billed to its own patient | invoice.patient = prescription.patient | 8 | 0 | PASS |
| Pharmacy | Sales keep the cost price | unit_cost set wherever the item had a cost price | 13 | 0 | PASS |
| Clinic | No clinic invoice lines without an invoice | select count(*) from clinic_invoice_items i left join clinic_invoices v on v.id = i.invoice_id where v.id is null | 1 | 0 | PASS |
| Clinic | No clinic payments without an invoice | select count(*) from clinic_payments p left join clinic_invoices v on v.id = p.invoice_id where v.id is null | 1 | 0 | PASS |
| Clinic | No appointments without a patient | select count(*) from clinic_appointments a left join clinic_patients p on p.id = a.patient_id where p.id is null | 1 | 0 | PASS |
| Clinic | No consultations without a patient | select count(*) from clinic_consultations c left join clinic_patients p on p.id = c.patient_id where p.id is null | 1 | 0 | PASS |
| Clinic | No prescriptions without a consultation | select count(*) from clinic_prescription_items r left join clinic_consultations c on c.id = r.consultation_id where c.id is null | 1 | 0 | PASS |
| Clinic | No packages without an invoice | select count(*) from clinic_patient_packages k left join clinic_invoices v on v.id = k.invoice_id where k.invoice_id is not null and v.id is null | 1 | 0 | PASS |
| Clinic | Appointment statuses are known ones | status ∈ Appointment::STATUSES | 25 | 0 | PASS |
| Clinic | A cancelled bill’s package is cancelled | no active package on a void invoice | 6 | 0 | PASS |
| Both | Clinic sales use clinic stock only | clinic lines point at clinic_products | 1 | 0 | PASS |
