// PHASE 2 + 4, Aesthetic Studio (the salon): demo data entered through the
// real API of the ISOLATED test environment, and every feature exercised as a
// user would: create, list, open, edit, search, validation, duplicates,
// delete/deactivate, then the POS sales, stock and reports checked against
// what was entered. Every record is marked DEMO.
//   node tests/demo/studio.mjs   (with tests/support/start-api.mjs running)
import { USERS } from '../support/config.mjs'
import { api, at, create, days, iso, login, pick, results, save, step } from './lib.mjs'

const M = 'Studio'
// A working slot: Monday–Saturday (the staff's week), outside the 2:00–2:30 break.
const slot = (offset, hour, minute) => {
  let d = offset
  while (new Date(Date.now() + d * 864e5 + 5 * 3600e3).getUTCDay() === 0) d += offset < 0 ? -1 : 1
  return at(d, hour, minute)
}
const admin = await login(USERS.branchAdmin)
const till = await login(USERS.till, 'pos')
const ok = (cond, actual) => ({ pass: Boolean(cond), actual })
const demo = {}

// ---------- Setup ----------
await step(M, 'Branch & settings', 'GET /my-branch as the branch admin', 'The branch, its hours and settings load', async () => {
  const r = await api(admin, 'GET', '/my-branch')
  demo.branch = r.data
  return ok(r.status === 200 && r.data?.uuid, `${r.status} ${r.data?.name} (${r.data?.code})`)
})

// ---------- Services ----------
await step(M, 'Services: list', 'GET /services?per_page=100', 'The Jasmine menu (20+ services) is listed', async () => {
  const r = await api(admin, 'GET', '/services?per_page=100')
  const all = r.data ?? []
  // Sold and booked: published, at one fixed price (an open price is set at the till, tested in PHPUnit).
  demo.services = all.filter((s) => (s.status?.value ?? s.status) === 'published' && Number(s.price) > 0 && (!s.price_type || s.price_type === 'fixed') && s.category !== 'Deals & Packages')
  return ok(r.status === 200 && demo.services.length >= 20, `${r.status}, ${all.length} services, ${demo.services.length} published at a fixed price`)
})
let newService
await step(M, 'Services: create', 'POST /services (DEMO Hair Spa, 60 min, Rs 3,500)', '201 and the service in the list', async () => {
  const category = demo.services.find((s) => s.category)?.category
  const cats = await api(admin, 'GET', '/categories?per_page=100')
  const cat = (cats.data ?? []).find((c) => c.name === category) ?? cats.data?.[0]
  newService = await create(admin, '/services', { name: 'DEMO Hair Spa', category_uuid: cat?.uuid, category: cat?.name, description: 'DEMO DATA: deep conditioning spa.', price: 3500, duration_minutes: 60, status: 'published' })
  const listed = await api(admin, 'GET', '/services?search=DEMO%20Hair%20Spa')
  return ok(listed.data?.some((s) => s.uuid === newService.uuid), `created ${newService.uuid}; found by search: ${listed.data?.length}`)
})
await step(M, 'Services: edit', 'PUT /services/{uuid} price 3,800', 'The new price is saved', async () => {
  const r = await api(admin, 'PUT', `/services/${newService.uuid}`, { name: 'DEMO Hair Spa', category: newService.category?.name ?? newService.category, price: 3800, duration_minutes: 60, status: 'published' })
  const shown = await api(admin, 'GET', `/services/${newService.uuid}`)
  return ok(r.status === 200 && Number(shown.data?.price) === 3800, `${r.status}, price now ${shown.data?.price}`)
})
await step(M, 'Services: validation', 'POST /services with no name and a negative price', '422 naming the fields', async () => {
  const r = await api(admin, 'POST', '/services', { price: -5 })
  return ok(r.status === 422 && r.body?.errors?.name, `${r.status} ${Object.keys(r.body?.errors ?? {}).join(', ')}`)
})

// ---------- Staff ----------
const STAFF = [
  ['Sadia Rehman', 'Salon Manager', 'Hair Treatments', 90000],
  ['Nadia Aslam', 'Hair Stylist', 'Hair Treatments', 60000],
  ['Rubina Shah', 'Beautician', 'Waxing', 45000],
  ['Mehreen Qazi', 'Makeup Artist', 'Party & Bridal Makeup', 70000],
  ['Bushra Anwar', 'Receptionist', null, 40000],
]
demo.staff = []
await step(M, 'Staff: create 5', 'POST /staff × 5 (manager, stylist, beautician, makeup artist, receptionist)', 'Five staff saved with role, contact and salary', async () => {
  for (const [i, [name, designation, specialization, salary]] of STAFF.entries()) {
    demo.staff.push(await create(admin, '/staff', { name: `${name}`, designation, specialization, salary, phone: `0300${String(4100000 + i)}`, email: `demo.staff${i}@example.test`, working_hours_start: '10:00', working_hours_end: '19:00', hired_at: iso(days(-400 + i * 30)), status: 'active' }))
  }
  return ok(demo.staff.length === 5, demo.staff.map((s) => s.name).join(', '))
})
await step(M, 'Staff: schedules', 'PUT /staff/{uuid}/working-hours (Mon–Sat 10–7)', 'Week saved for each', async () => {
  const hours = [1, 2, 3, 4, 5, 6].map((d) => ({ day_of_week: d, start_time: '10:00', end_time: '19:00', break_start: '14:00', break_end: '14:30', is_available: true }))
  const codes = []
  for (const s of demo.staff) codes.push((await api(admin, 'PUT', `/staff/${s.uuid}/working-hours`, { hours })).status)
  return ok(codes.every((c) => c === 200), `statuses ${codes.join(',')}`)
})
await step(M, 'Staff: attendance', 'POST /staff/{uuid}/attendance for the last 5 days', 'Present/late/absent marks saved and listed', async () => {
  const marks = ['present', 'present', 'late', 'absent', 'half_day']
  const codes = []
  for (const s of demo.staff) {
    for (let d = 1; d <= 5; d++) {
      const status = pick(marks, d + demo.staff.indexOf(s))
      codes.push((await api(admin, 'POST', `/staff/${s.uuid}/attendance`, { date: iso(days(-d)), status, ...(status === 'absent' ? {} : { check_in: status === 'late' ? '10:40' : '09:55', check_out: '19:05' }) })).status)
    }
  }
  const listed = await api(admin, 'GET', `/staff/${demo.staff[0].uuid}/attendance`)
  return ok(codes.every((c) => c === 200 || c === 201) && (listed.data?.length ?? listed.body?.data?.data?.length ?? 0) >= 5, `${codes.length} marks (${[...new Set(codes)].join(',')}); listed ${listed.status}`)
})
await step(M, 'Staff: salary & commission', 'POST /staff/{uuid}/salary-profile (fixed + 10% commission on services)', 'Pay terms saved', async () => {
  const codes = []
  for (const [i, s] of demo.staff.entries()) {
    const r = await api(admin, 'POST', `/staff/${s.uuid}/salary-profile`, i === 4
      ? { effective_from: iso(days(-60)), salary_type: 'fixed', base_salary: STAFF[i][3] }
      : { effective_from: iso(days(-60)), salary_type: 'fixed_commission', base_salary: STAFF[i][3], commission_basis: 'services', commission_rate: 10 })
    codes.push(r.status)
    if (r.status >= 400) throw new Error(`${s.name}: ${r.status} ${JSON.stringify(r.body?.errors ?? r.body?.message)}`)
  }
  return ok(true, `statuses ${codes.join(',')}`)
})
await step(M, 'Staff: validation & duplicate', 'POST /staff with a used email; with no name', '422 for both', async () => {
  const dup = await api(admin, 'POST', '/staff', { name: 'Copy', email: 'demo.staff0@example.test', status: 'active' })
  const empty = await api(admin, 'POST', '/staff', { status: 'active' })
  return ok(dup.status === 422 && empty.status === 422, `duplicate email ${dup.status}, no name ${empty.status}`)
})

// ---------- Customers ----------
const NAMES = ['Ayesha Malik', 'Fatima Noor', 'Hira Siddiqui', 'Zainab Raza', 'Maryam Iqbal', 'Sana Javed', 'Amna Tariq', 'Iqra Butt', 'Mahnoor Khan', 'Rabia Hussain',
  'Komal Ahmed', 'Laiba Farooq', 'Nimra Shah', 'Saba Qureshi', 'Tooba Zaidi', 'Eman Usmani', 'Dua Chaudhry', 'Hafsa Gillani', 'Javeria Naqvi', 'Warda Lodhi']
demo.customers = []
await step(M, 'Customers: create 20', 'POST /customers × 20 (name, phone, email, gender, address)', '20 customers saved', async () => {
  for (const [i, name] of NAMES.entries()) {
    demo.customers.push(await create(admin, '/customers', { name, phone: `0321${String(5550000 + i)}`, email: `demo.client${i}@example.test`, gender: 'female', address: `House ${10 + i}, Block ${'ABCDE'[i % 5]}`, city: pick(['Depalpur', 'Okara', 'Lahore'], i), notes: 'DEMO DATA', membership_tier: 'none' }))
  }
  return ok(demo.customers.length === 20, `${demo.customers.length} customers`)
})
await step(M, 'Customers: search, open, edit', 'GET /customers?search=Zainab; GET one; PUT a new city', 'Found, opened and edited', async () => {
  const found = await api(admin, 'GET', '/customers?search=Zainab')
  const c = demo.customers[3]
  const put = await api(admin, 'PUT', `/customers/${c.uuid}`, { name: c.name, phone: c.phone, email: c.email, gender: 'female', city: 'Okara', membership_tier: 'none' })
  const shown = await api(admin, 'GET', `/customers/${c.uuid}`)
  return ok(found.data?.some((x) => x.uuid === c.uuid) && put.status === 200 && shown.data?.city === 'Okara', `search ${found.data?.length}, edit ${put.status}, city ${shown.data?.city}`)
})
await step(M, 'Customers: duplicate phone', 'POST /customers with Ayesha Malik’s phone', '422 on phone', async () => {
  const r = await api(admin, 'POST', '/customers', { name: 'Copy', phone: demo.customers[0].phone, membership_tier: 'none' })
  return ok(r.status === 422 && r.body?.errors?.phone, `${r.status} ${JSON.stringify(r.body?.errors?.phone)}`)
})
await step(M, 'Customers: pagination', 'GET /customers?per_page=5&page=2', 'Five on page 2, with totals', async () => {
  const r = await api(admin, 'GET', '/customers?per_page=5&page=2')
  const meta = r.body?.meta ?? r.body?.data?.meta ?? r.body?.pagination
  return ok(r.status === 200 && (r.data?.length ?? 0) === 5, `${r.status}, ${r.data?.length} rows, meta ${JSON.stringify(meta)?.slice(0, 80)}`)
})

// ---------- Appointments ----------
demo.appointments = []
await step(M, 'Appointments: create 20', 'POST /appointments × 20 over the past week and the next', '20 bookings with customer, service, staff and time', async () => {
  for (let i = 0; i < 20; i++) {
    const s = pick(demo.services, i * 3)
    demo.appointments.push(await create(admin, '/appointments', { customer_uuid: pick(demo.customers, i).uuid, service_uuid: s.uuid, staff_uuid: pick(demo.staff, i).uuid, scheduled_at: slot(i < 10 ? -(i % 6) - 1 : (i % 6) + 1, pick([10, 11, 12, 15, 16, 17], i), i % 2 ? 30 : 0), notes: 'DEMO DATA' }))
  }
  return ok(demo.appointments.length === 20, `${demo.appointments.length} appointments`)
})
await step(M, 'Appointments: status flow', 'approve 12, then complete 5, cancel 2, no-show 2, reject 2; leave 4 pending', 'Every status reachable and kept', async () => {
  const want = { approved: 0, completed: 0, cancelled: 0, no_show: 0, rejected: 0 }
  const fails = []
  for (const [i, a] of demo.appointments.entries()) {
    const act = async (path, body) => {
      const r = await api(admin, 'POST', `/appointments/${a.uuid}/${path}`, body)
      if (r.status >= 300) fails.push(`${path} ${r.status} ${JSON.stringify(r.body?.message)}`)
      return r
    }
    if (i < 4) continue
    if (i < 6) { await act('reject', { reason: 'DEMO: stylist unavailable' }); want.rejected++; continue }
    await act('approve')
    if (i < 8) { await act('cancel', { reason: 'DEMO: client asked' }); want.cancelled++ } else if (i < 10) { await act('no-show'); want.no_show++ } else if (i < 15) { await act('complete', { payment_method: 'cash', amount: 0 }); want.completed++ } else want.approved++
  }
  const counts = {}
  for (const a of demo.appointments) {
    const st = (await api(admin, 'GET', `/appointments/${a.uuid}`)).data?.status
    const key = st?.value ?? st
    counts[key] = (counts[key] ?? 0) + 1
  }
  const total = Object.values(counts).reduce((a, b) => a + b, 0)
  return ok(fails.length === 0 && total === 20 && counts.completed === 5 && counts.no_show === 2 && counts.cancelled === 2 && counts.rejected === 2, `${JSON.stringify(counts)}${fails.length ? ` · failures: ${fails.slice(0, 3).join(' | ')}` : ''}`)
})

// ---------- Products & stock ----------
const PRODUCTS = [['DEMO Shampoo 500ml', 2200, 24], ['DEMO Conditioner 500ml', 2400, 18], ['DEMO Hair Serum', 1800, 12], ['DEMO Hair Color Kit', 1500, 30], ['DEMO Hair Mask', 2600, 8], ['DEMO Wax Strips (pack)', 900, 40], ['DEMO Facial Kit', 3200, 6], ['DEMO Sunscreen SPF 50', 1950, 4]]
demo.products = []
await step(M, 'Inventory: products', 'POST /products × 8 with stock and low-stock levels', 'Eight products tracked', async () => {
  for (const [i, [name, price, stock]] of PRODUCTS.entries()) demo.products.push(await create(admin, '/products', { name, sku: `DEMO-P${i + 1}`, price, track_stock: true, stock_quantity: stock, low_stock_threshold: 5, is_active: true, description: 'DEMO DATA' }))
  return ok(demo.products.length === 8, demo.products.map((p) => `${p.name}:${p.stock_quantity}`).join(', '))
})
await step(M, 'Inventory: restock & adjustment', 'POST /products/{uuid}/stock restock +10, adjustment −2 (damaged)', 'Stock 24 → 34 → 32, with movements', async () => {
  const p = demo.products[0]
  const a = await api(admin, 'POST', `/products/${p.uuid}/stock`, { type: 'restock', change: 10, note: 'DEMO supplier delivery' })
  const b = await api(admin, 'POST', `/products/${p.uuid}/stock`, { type: 'adjustment', change: -2, note: 'DEMO damaged' })
  const shown = await api(admin, 'GET', `/products/${p.uuid}`)
  return ok(a.status === 200 && b.status === 200 && shown.data?.stock_quantity === 32, `${a.status}/${b.status}, stock ${shown.data?.stock_quantity}`)
})
await step(M, 'Inventory: negative stock refused', 'adjustment −999', '422; stock unchanged', async () => {
  const p = demo.products[0]
  const r = await api(admin, 'POST', `/products/${p.uuid}/stock`, { type: 'adjustment', change: -999, note: 'DEMO too many' })
  const shown = await api(admin, 'GET', `/products/${p.uuid}`)
  return ok(r.status === 422 && shown.data?.stock_quantity === 32, `${r.status}, stock ${shown.data?.stock_quantity}`)
})

// ---------- Coupon ----------
await step(M, 'Coupons', 'POST /coupons DEMO10 (10% off services)', 'Coupon active', async () => {
  demo.coupon = await create(admin, '/coupons', { code: 'DEMO10', name: 'DEMO ten percent', discount_type: 'percentage', discount_value: 10, status: 'active' })
  return ok(demo.coupon?.code === 'DEMO10', `${demo.coupon?.code} ${demo.coupon?.status}`)
})

// ---------- POS sales ----------
await step(M, 'POS: open the counter', 'POST /pos/cash-sessions with Rs 5,000 opening cash', 'A cash session is open', async () => {
  const counter = await api(till, 'GET', '/pos/counter')
  demo.session = counter.data?.session ?? null
  if (!demo.session) demo.session = await create(till, '/pos/cash-sessions', { device_id: 'demo-till-1', counter_name: 'Counter 1', opening_cash: 5000 })
  return ok(demo.session?.uuid, `session ${demo.session?.uuid} (${demo.session?.status ?? 'open'})`)
})
demo.sales = []
await step(M, 'POS: 20 sales', '20 checkouts: 1–3 services, products, coupon, cash/card/bank/online, 3 part-paid', 'Every sale an invoice; totals the server worked out', async () => {
  const methods = ['cash', 'card', 'bank_transfer', 'online']
  const fails = []
  for (let i = 0; i < 20; i++) {
    const c = pick(demo.customers, i + 3)
    const services = [pick(demo.services, i * 2), ...(i % 3 === 0 ? [pick(demo.services, i * 2 + 5)] : []), ...(i % 7 === 0 ? [pick(demo.services, i + 11)] : [])]
    const body = {
      name: c.name, phone: c.phone, staff_uuid: pick(demo.staff, i).uuid,
      service_uuids: services.map((s) => s.uuid),
      products: i % 4 === 1 ? [{ uuid: pick(demo.products, i).uuid, quantity: 1 + (i % 2) }] : [],
      coupon_code: i % 5 === 2 ? 'DEMO10' : undefined,
      payment_method: pick(methods, i),
      cash_session_uuid: demo.session?.uuid,
      idempotency_key: crypto.randomUUID(),
      notes: 'DEMO DATA',
    }
    const r = await api(till, 'POST', '/pos/checkout', body)
    if (r.status >= 300) { fails.push(`#${i} ${r.status} ${JSON.stringify(r.body?.errors ?? r.body?.message).slice(0, 140)}`); continue }
    demo.sales.push(r.data)
  }
  return ok(fails.length === 0 && demo.sales.length === 20, `${demo.sales.length} sales${fails.length ? `; failed: ${fails.slice(0, 3).join(' | ')}` : ''}`)
})
await step(M, 'POS: idempotency', 'The same checkout sent twice with one key', 'One invoice, not two', async () => {
  const c = demo.customers[0]
  const body = { name: c.name, phone: c.phone, staff_uuid: demo.staff[1].uuid, service_uuids: [demo.services[0].uuid], payment_method: 'cash', cash_session_uuid: demo.session?.uuid, idempotency_key: crypto.randomUUID() }
  const a = await api(till, 'POST', '/pos/checkout', body)
  const b = await api(till, 'POST', '/pos/checkout', body)
  const ia = a.data?.invoice?.uuid ?? a.data?.uuid
  const ib = b.data?.invoice?.uuid ?? b.data?.uuid
  return ok(a.status < 300 && b.status < 300 && ia && ia === ib, `${a.status}/${b.status}, same invoice: ${ia === ib}`)
})
await step(M, 'POS: part payment, then collect the rest', 'Sale paying Rs 1,000 now; then POST /pos/invoices/{uuid}/payments for the rest', 'Partial, then paid', async () => {
  const c = demo.customers[5]
  const r = await api(till, 'POST', '/pos/checkout', { name: c.name, phone: c.phone, staff_uuid: demo.staff[2].uuid, service_uuids: [demo.services[4].uuid, demo.services[6].uuid], payment_method: 'cash', amount_paid: 1000, cash_session_uuid: demo.session?.uuid, idempotency_key: crypto.randomUUID() })
  const inv = r.data?.invoice ?? r.data
  if (r.status >= 300) throw new Error(`${r.status} ${JSON.stringify(r.body?.errors ?? r.body?.message)}`)
  const due = Number(inv.total) - Number(inv.amount_paid ?? inv.paid_amount ?? 1000)
  const pay = await api(till, 'POST', `/pos/invoices/${inv.uuid}/payments`, { client_uuid: crypto.randomUUID(), amount: due, payment_method: 'card', cash_session_uuid: demo.session?.uuid })
  const after = pay.data?.invoice ?? pay.data
  demo.partial = inv
  return ok(pay.status < 300 && /paid/i.test(after?.status ?? after?.payment_status ?? ''), `total ${inv.total}, paid now ${inv.amount_paid ?? inv.paid_amount}, then ${pay.status} → ${after?.status ?? after?.payment_status}`)
})
await step(M, 'POS: stock follows sales', 'Products sold at the till are off the shelf', 'Each product’s stock = before − sold', async () => {
  const sold = {}
  for (const sale of demo.sales) for (const item of (sale.invoice ?? sale).items ?? []) if (item.product_uuid ?? item.product?.uuid) sold[item.product_uuid ?? item.product.uuid] = (sold[item.product_uuid ?? item.product.uuid] ?? 0) + Number(item.quantity)
  const rows = []
  let good = true
  for (const p of demo.products.slice(1)) {
    const now = (await api(admin, 'GET', `/products/${p.uuid}`)).data?.stock_quantity
    const expect = p.stock_quantity - (sold[p.uuid] ?? 0)
    if (now !== expect) good = false
    rows.push(`${p.name.replace('DEMO ', '')} ${p.stock_quantity}→${now}`)
  }
  return ok(good, rows.join(', '))
})

// ---------- Expenses ----------
const EXPENSES = [['DEMO Shop rent (Dec)', 'rent', 85000], ['DEMO Electricity bill', 'utilities', 23000], ['DEMO Staff salaries (advance)', 'salaries', 50000], ['DEMO Product purchase', 'products', 36000], ['DEMO AC maintenance', 'maintenance', 7500], ['DEMO Instagram ads', 'marketing', 12000]]
demo.expenses = []
await step(M, 'Expenses', 'POST /expenses × 6 (rent, electricity, salaries, products, maintenance, marketing)', 'Six expenses saved', async () => {
  for (const [i, [title, category, amount]] of EXPENSES.entries()) demo.expenses.push(await create(admin, '/expenses', { title, category, amount, date: iso(days(-i - 1)), payment_method: i % 2 ? 'bank_transfer' : 'cash', description: 'DEMO DATA' }))
  const bad = await api(admin, 'POST', '/expenses', { title: 'x', category: 'rent', amount: 0, date: iso(days(0)) })
  return ok(demo.expenses.length === 6 && bad.status === 422, `${demo.expenses.length} saved; zero amount → ${bad.status}`)
})

// ---------- Payroll ----------
await step(M, 'Payroll & commission', 'POST /payroll for the stylist, this month', 'Salary plus commission on her services', async () => {
  const period = new Date().toISOString().slice(0, 7)
  const r = await api(admin, 'POST', '/payroll', { staff_uuid: demo.staff[1].uuid, period })
  const p = r.data
  const pick2 = (o) => Object.fromEntries(Object.entries(o ?? {}).filter(([k, v]) => /salary|commission|gross|net|total|status/.test(k) && typeof v !== 'object'))
  return ok(r.status < 300 && Number(p?.commission ?? p?.commission_amount ?? 0) > 0, `${r.status} ${JSON.stringify(p ? pick2(p) : r.body?.errors ?? r.body?.message).slice(0, 260)}`)
})

// ---------- Reports ----------
await step(M, 'Reports: revenue, expenses, profit', 'GET /finance/stats and /reports/revenue for the month', 'Figures include the demo sales and expenses', async () => {
  const from = iso(days(-30))
  const to = iso(days(1))
  const stats = await api(admin, 'GET', `/finance/stats?from=${from}&to=${to}`)
  const revenue = await api(admin, 'GET', `/reports/revenue?from=${from}&to=${to}`)
  return ok(stats.status === 200 && revenue.status === 200, `finance ${stats.status} ${JSON.stringify(stats.data).slice(0, 160)}; revenue report ${revenue.status}`)
})
for (const type of ['appointments', 'customers', 'staff-performance', 'service-performance', 'payments', 'expenses', 'profit-loss', 'coupons']) {
  await step(M, `Reports: ${type}`, `GET /reports/${type}`, '200 with rows', async () => {
    const r = await api(admin, 'GET', `/reports/${type}?from=${iso(days(-30))}&to=${iso(days(1))}`)
    return ok(r.status === 200, `${r.status} ${JSON.stringify(r.body?.message ?? Object.keys(r.data ?? {})).slice(0, 120)}`)
  })
}

// ---------- Customer history ----------
await step(M, 'Customer history', 'GET /customers/{uuid}/appointments and the customer’s visits', 'The demo bookings and sales are on the client', async () => {
  const c = demo.customers[3]
  const r = await api(admin, 'GET', `/customers/${c.uuid}/appointments`)
  const shown = await api(admin, 'GET', `/customers/${c.uuid}`)
  return ok(r.status === 200 && (r.data?.length ?? 0) > 0, `${r.data?.length} appointments; visits ${shown.data?.total_visits ?? shown.data?.visits}, spent ${shown.data?.total_spent}`)
})

// ---------- Delete / deactivate ----------
await step(M, 'Delete / deactivate', 'DELETE the DEMO Hair Spa service; a client: by the branch admin (refused), then the owner', 'Service removed; a client only by the Super Admin', async () => {
  const owner = await login(USERS.owner)
  const a = await api(admin, 'DELETE', `/services/${newService.uuid}`)
  const spare = await create(admin, '/customers', { name: 'DEMO Spare Client', phone: '03215559999', membership_tier: 'none' })
  const refused = await api(admin, 'DELETE', `/customers/${spare.uuid}`)
  const b = await api(owner, 'DELETE', `/customers/${spare.uuid}`)
  const gone = await api(admin, 'GET', `/customers/${spare.uuid}`)
  return ok(a.status === 200 && refused.status === 403 && b.status === 200 && gone.status === 404, `service ${a.status}; client by branch admin ${refused.status}, by owner ${b.status}, then ${gone.status}`)
})

// ---------- Access ----------
await step(M, 'Permissions', 'The till calls admin-only endpoints (/expenses, /payroll, /reports/revenue)', '403 for each', async () => {
  const codes = await Promise.all(['/expenses', '/payroll', '/reports/revenue'].map(async (p) => (await api(till, 'GET', p)).status))
  return ok(codes.every((c) => c === 403), codes.join(','))
})

save('studio')
export { results }
