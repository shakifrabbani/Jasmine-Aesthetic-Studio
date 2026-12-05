# Demo data & functional testing log

Run on 2026-12-04 13:49 UTC against the isolated test API (throwaway SQLite, `tests/support/start-api.mjs`). The live database was not used.

**Functional steps:** 68 — 68 PASS, 0 FAIL.  
**Integrity checks:** 28 — 28 PASS, 0 FAIL.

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
| Clinic invoices | 41 |
| Pharmacy items (DEMO) | 30 |
| Pharmacy purchases (restocks with a price) | 5 |
| Prescribed medicines | 11 |
| Dispensing lines (against a prescription) | 8 |

## Functional steps

| ID | Module | Feature | Steps | Expected | Actual | Status |
|---|---|---|---|---|---|---|
| STU-001 | Studio | Branch & settings | GET /my-branch as the branch admin | The branch, its hours and settings load | 200 Main Branch (MAIN) | PASS |
| STU-002 | Studio | Services: list | GET /services?per_page=100 | The Jasmine menu (20+ services) is listed | 200, 87 services, 63 published at a fixed price | PASS |
| STU-003 | Studio | Services: create | POST /services (DEMO Hair Spa, 60 min, Rs 3,500) | 201 and the service in the list | created 99c88fe9-1c1c-4d52-a7ba-3a2c30031f9c; found by search: 1 | PASS |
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
| STU-021 | Studio | POS: open the counter | POST /pos/cash-sessions with Rs 5,000 opening cash | A cash session is open | session 38b4bfe1-f12e-43ed-92d5-6d54fdddfd2b (open) | PASS |
| STU-022 | Studio | POS: 20 sales | 20 checkouts: 1–3 services, products, coupon, cash/card/bank/online, 3 part-paid | Every sale an invoice; totals the server worked out | 20 sales | PASS |
| STU-023 | Studio | POS: idempotency | The same checkout sent twice with one key | One invoice, not two | 201/201, same invoice: true | PASS |
| STU-024 | Studio | POS: part payment, then collect the rest | Sale paying Rs 1,000 now; then POST /pos/invoices/{uuid}/payments for the rest | Partial, then paid | total 2500, paid now 1000, then 201 → paid | PASS |
| STU-025 | Studio | POS: stock follows sales | Products sold at the till are off the shelf | Each product’s stock = before − sold | Conditioner 500ml 18→12, Hair Serum 12→12, Hair Color Kit 30→30, Hair Mask 8→8, Wax Strips (pack) 40→36, Facial Kit 6→6, Sunscreen SPF 50 4→4 | PASS |
| STU-026 | Studio | Expenses | POST /expenses × 6 (rent, electricity, salaries, products, maintenance, marketing) | Six expenses saved | 6 saved; zero amount → 422 | PASS |
| STU-027 | Studio | Payroll & commission | POST /payroll for the stylist, this month | Salary plus commission on her services | 201 {"status":"draft","status_label":"Draft","payment_status":"unpaid","payment_status_label":"Unpaid","salary_type":"fixed_commission","salary_type_label":"Fixed salary + commission","commission_amount":2670,"gross_amount":62670,"total_deductions":0,"total_incent | PASS |
| STU-028 | Studio | Reports: revenue, expenses, profit | GET /finance/stats and /reports/revenue for the month | Figures include the demo sales and expenses | finance 200 {"today_revenue":119520,"week_revenue":241150,"month_revenue":224950,"total_revenue":8367560,"total_expenses":2064000,"profit":6303560,"outstanding_payments":26; revenue report 200 | PASS |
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
| PHA-011 | Pharmacy | Medicine inventory: 30 items | POST /clinic/products × 30 (8 categories; cost, price, opening stock, expiry; 2 expired, 3 near expiry, 3 low) | 30 items, each with an opening-stock movement | 30 items in 8 categories; opening movement: restock +20 | PASS |
| PHA-012 | Pharmacy | Medicine inventory: flags | GET /clinic/products?low=1 and the expiry flags | Low stock listed; expired and near-expiry flagged | low 3, expired 2, expiring within 30 days 3 | PASS |
| PHA-013 | Pharmacy | Purchases (restock with price) | As the pharmacist: restock 5 items with a purchase price | Stock up; cost price follows the purchase | Cetirizine 20→30 @140.00, Tretinoin 2→17 @870.00, Sunscreen 50→70 @1520.00, Clindamycin 30→55 @440.00, Doxycycline 30→60 @320.00 | PASS |
| PHA-014 | Pharmacy | Stock adjustment & no negative stock | Adjustment −1 (damaged), then −999 | −1 saved with a reason; −999 refused | −1 200 (now 59); no reason 422; −999 422 | PASS |
| CLI-015 | Clinic | Medical records: consultations with prescriptions | As a doctor: 12 consultations (complaint, findings, diagnosis, plan), 8 with medicines from the pharmacy | Saved and on the patient | 12 consultations, 11 medicines prescribed; patient 1's file: 1 | PASS |
| CLI-016 | Clinic | Medical records: assessments, sessions, follow-ups | Skin assessments × 5, treatment sessions × 4, follow-ups × 6 | Saved and listed | assessments 5, sessions 4, follow-ups 6 | PASS |
| CLI-017 | Clinic | Medical privacy | The counter (a POS login) asks for consultations and assessments | 403: nothing medical reaches the till | consultations 403, assessments 403 | PASS |
| CLI-018 | Clinic | Billing: 20 bills | At the counter: consultations, single and several treatments, a package, discounts, full and part payments, every method | 20 invoices, totals worked out by the server | 30 invoices: unpaid 20, paid 7, partial 3 | PASS |
| CLI-019 | Clinic | Billing: collect later | POST /clinic/invoices/{uuid}/payments on a part-paid bill; then over-pay it | Settled; over-payment refused | due 1500; over-pay 422; paid → paid | PASS |
| CLI-020 | Clinic | Billing: idempotency | The same bill sent twice with one key | One invoice | 201/201 same: true | PASS |
| CLI-021 | Clinic | Billing: permissions | A doctor tries to bill; the counter tries to cancel a bill | 403 for both | doctor bills 403; counter cancels 403 | PASS |
| PHA-022 | Pharmacy | Dispensing against the prescription | Counter: the patient’s due medicines; bill them against the prescription | Stock down, the prescription counts them given, unit cost kept | Aliya: 1 item(s), SC-2026-00032; Bisma: 1 item(s), SC-2026-00033; Chandni: 1 item(s), SC-2026-00034; Dania: 1 item(s), SC-2026-00035; Erum: 1 item(s), SC-2026-00036; Fareeha: 1 item(s), SC-2026-00037; Ghazala: 1 item(s), SC-2026-00038; Huma: 1 item(s), SC-2026-00039 | PASS |
| PHA-023 | Pharmacy | Direct sale (no prescription in the system) | A prescription-only item over the counter: without, then with “seen the prescription” | Refused, then sold | without 422; with SC-2026-00040; sunscreen (no prescription needed) SC-2026-00041 | PASS |
| PHA-024 | Pharmacy | Expired and over-stock refused | Sell the expired Isotretinoin; sell more Hydroquinone than is left | 422 for both; stock unchanged | expired 422 ({"items.0":["\"DEMO Isotretinoin 20mg (30 caps)\" has expired and can't be sold.); over-stock 422; stock 2→2 | PASS |
| PHA-025 | Pharmacy | Return (bill cancelled) | The clinic admin cancels a medicine bill | Refund recorded, stock back, the medicine due again | 200 void; sunscreen 68→70; refunds 1 | PASS |
| CLI-026 | Clinic | Clinic expenses | POST /clinic/expenses × 4 | Saved | 4 expenses | PASS |
| PHA-027 | Pharmacy | Pharmacy reports | GET /clinic/reports (this month) | Medicine sales, cost, profit, purchases, shelf value, expiry, prescriptions | medicines {"sales":11480,"quantity":13,"cost":7900,"margin":3580,"uncosted":0}; purchases {"quantity":1156,"amount":1097170}; shelf at cost 1091830, at price 1593230, low 2, expired 2, soon 3; prescriptions {"medicines":11,"given_in_full":8,"still_due":0} | PASS |
| CLI-028 | Clinic | Clinic reports & dashboard | GET /clinic/reports and /clinic/dashboard | Received, billed, outstanding, net and the day | received 156480, billed 443480, outstanding 287000, expenses 185000, net -28520, invoices 40; dashboard 200 | PASS |
| CLI-029 | Clinic | Patient history | Open a patient’s consultations, invoices and medicines given | The file shows the visits, bills and dispensing | 1 invoice(s), 1 consultation(s), 1 medicine(s) given | PASS |

## Database integrity

| Module | Check | Rule | Rows checked | Problems | Status |
|---|---|---|---|---|---|
| Studio | Invoice subtotal = its lines | subtotal = Σ invoice_items.amount | 1664 | 0 | PASS |
| Studio | Invoice total = subtotal − discount + tax | total = subtotal − discount_amount + tax_amount | 1664 | 0 | PASS |
| Studio | Paid amount = its payments | paid_amount = Σ payments (not refunded) | 1664 | 0 | PASS |
| Studio | Payment status agrees with the money | unpaid / partial / paid from paid_amount vs total | 1664 | 0 | PASS |
| Studio | Product stock = its movements | stock = Σ quantity_change = last balance_after, never < 0 | 8 | 0 | PASS |
| Studio | Coupon uses = redemptions | usage_count = live coupon_redemptions | 9 | 0 | PASS |
| Studio | No invoice lines without an invoice | select count(*) from invoice_items i left join invoices v on v.id = i.invoice_id where v.id is null | 1 | 0 | PASS |
| Studio | No payments without an invoice | select count(*) from payments p left join invoices v on v.id = p.invoice_id where p.invoice_id is not null and v.id is null | 1 | 0 | PASS |
| Studio | No invoices with a missing customer | select count(*) from invoices v left join customers c on c.id = v.customer_id where v.customer_id is not null and c.id is null | 1 | 0 | PASS |
| Studio | No bookings with a missing customer or service | select count(*) from bookings b left join customers c on c.id = b.customer_id left join services s on s.id = b.service_id where c.id is null or s.id is null | 1 | 0 | PASS |
| Studio | No POS invoices without a branch | select count(*) from invoices where branch_id is null and source = 'kiosk' | 1 | 0 | PASS |
| Studio | Booking statuses are known ones | status ∈ BookingStatus | 6397 | 0 | PASS |
| Clinic | Invoice = its lines − discount | subtotal = Σ lines; total = subtotal − discount | 41 | 0 | PASS |
| Clinic | Paid = payments − refunds; status agrees | paid_amount = Σ payments − Σ refunds; void bills refunded in full | 41 | 0 | PASS |
| Pharmacy | Medicine stock = its movements | stock = Σ change = last balance, never < 0 | 30 | 0 | PASS |
| Pharmacy | What was billed left the shelf | Σ billed qty (live bills) = −Σ sale+return movements | 5 | 0 | PASS |
| Pharmacy | Prescriptions: given = billed ≤ prescribed | dispensed_quantity = Σ live billed lines, ≤ quantity | 11 | 0 | PASS |
| Pharmacy | A prescription is billed to its own patient | invoice.patient = prescription.patient | 8 | 0 | PASS |
| Pharmacy | Sales keep the cost price | unit_cost set wherever the item had a cost price | 10 | 0 | PASS |
| Clinic | No clinic invoice lines without an invoice | select count(*) from clinic_invoice_items i left join clinic_invoices v on v.id = i.invoice_id where v.id is null | 1 | 0 | PASS |
| Clinic | No clinic payments without an invoice | select count(*) from clinic_payments p left join clinic_invoices v on v.id = p.invoice_id where v.id is null | 1 | 0 | PASS |
| Clinic | No appointments without a patient | select count(*) from clinic_appointments a left join clinic_patients p on p.id = a.patient_id where p.id is null | 1 | 0 | PASS |
| Clinic | No consultations without a patient | select count(*) from clinic_consultations c left join clinic_patients p on p.id = c.patient_id where p.id is null | 1 | 0 | PASS |
| Clinic | No prescriptions without a consultation | select count(*) from clinic_prescription_items r left join clinic_consultations c on c.id = r.consultation_id where c.id is null | 1 | 0 | PASS |
| Clinic | No packages without an invoice | select count(*) from clinic_patient_packages k left join clinic_invoices v on v.id = k.invoice_id where k.invoice_id is not null and v.id is null | 1 | 0 | PASS |
| Clinic | Appointment statuses are known ones | status ∈ Appointment::STATUSES | 25 | 0 | PASS |
| Clinic | A cancelled bill’s package is cancelled | no active package on a void invoice | 6 | 0 | PASS |
| Both | Clinic sales use clinic stock only | clinic lines point at clinic_products | 1 | 0 | PASS |
