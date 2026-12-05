// PHASE 2 + 3 + 4, Skin Clinic and its pharmacy: demo data entered through the
// real API of the ISOLATED test environment and every feature exercised as
// each role would: doctors, patients, appointments, medical records (all
// marked DEMO — fictional), treatments, billing, and the pharmacy end to end:
// stock, purchases, prescriptions, dispensing, expiry, returns and reports.
//   node tests/demo/clinic.mjs   (with tests/support/start-api.mjs running)
import { USERS } from '../support/config.mjs'
import { api, at, create, days, iso, login, pick, results, save, step } from './lib.mjs'

const C = 'Clinic'
const P = 'Pharmacy'
const admin = await login(USERS.clinicAdmin)
const reception = await login(USERS.receptionist)
const doctor = await login(USERS.doctor)
const pharmacist = await login(USERS.pharmacist)
const counter = await login(USERS.counter, 'pos')
const ok = (cond, actual) => ({ pass: Boolean(cond), actual })
const demo = {}
const FICTIONAL = 'DEMO DATA — fictional record, not a real patient.'

// ---------- Setup ----------
await step(C, 'Clinic profile & settings', 'GET /clinic/settings; PUT a tagline', 'Profile saved', async () => {
  const s = await api(admin, 'GET', '/clinic/settings')
  const put = await api(admin, 'PUT', '/clinic/settings', { ...s.data, tagline: 'Where Science Meets Radiance' })
  return ok(s.status === 200 && put.status === 200, `${s.status}/${put.status} ${s.data?.name}, booking online: ${s.data?.online_booking}`)
})

// ---------- Doctors & staff ----------
const STAFF = [
  ['Dr. Ayesha Kamal (DEMO)', 'doctor', 'Consultant Dermatologist'],
  ['Dr. Bilal Hassan (DEMO)', 'doctor', 'Dermatologist'],
  ['Dr. Sara Imtiaz (DEMO)', 'doctor', 'Aesthetic Physician'],
  ['Nurse Farah Yousaf (DEMO)', 'therapist', 'Nurse'],
  ['Hina Latif (DEMO)', 'receptionist', 'Receptionist'],
  ['Kamran Akhtar (DEMO)', 'other', 'Clinic Manager'],
]
demo.staff = []
await step(C, 'Doctors & staff: create 6', 'POST /clinic/staff × 6 (2 dermatologists, aesthetic physician, nurse, receptionist, manager)', 'Six staff with role and title', async () => {
  for (const [i, [name, kind, title]] of STAFF.entries()) demo.staff.push(await create(admin, '/clinic/staff', { name, kind, title, phone: `0333${String(7700000 + i)}`, email: `demo.clinic${i}@example.test`, bio: FICTIONAL, show_on_website: false, status: 'active' }))
  const list = await api(admin, 'GET', '/clinic/staff?search=DEMO&per_page=50')
  return ok(demo.staff.length === 6 && (list.data?.length ?? 0) >= 6, `${demo.staff.length} saved, ${list.data?.length} found by search`)
})
const doctors = () => demo.staff.slice(0, 3)

// ---------- Treatments ----------
await step(C, 'Treatments: list', 'GET /clinic/lookup/treatments', '15+ active treatments', async () => {
  const r = await api(admin, 'GET', '/clinic/lookup/treatments')
  demo.treatments = (r.data ?? []).filter((t) => (t.price_type ?? 'fixed') === 'fixed' && Number(t.price) > 0)
  return ok(r.status === 200 && (r.data?.length ?? 0) >= 15, `${r.data?.length} treatments, ${demo.treatments.length} at a fixed price`)
})
await step(C, 'Treatments: create, edit, duplicate', 'POST DEMO Dermaplaning; PUT its price; POST it again', 'Saved, edited; the copy refused', async () => {
  const t = await create(admin, '/clinic/treatments', { name: 'DEMO Dermaplaning', category_uuid: null, description: FICTIONAL, price_type: 'fixed', price: 4500, duration_minutes: 45, status: 'active', show_on_website: false })
  const put = await api(admin, 'PUT', `/clinic/treatments/${t.uuid}`, { name: 'DEMO Dermaplaning', description: FICTIONAL, price_type: 'fixed', price: 4800, duration_minutes: 45, status: 'active', show_on_website: false })
  const dup = await api(admin, 'POST', '/clinic/treatments', { name: 'DEMO Dermaplaning', price_type: 'fixed', price: 1, duration_minutes: 30, status: 'active' })
  demo.newTreatment = put.data
  return ok(put.status === 200 && Number(put.data?.price) === 4800 && dup.status === 422, `edit ${put.status} → ${put.data?.price}; duplicate ${dup.status}`)
})
await step(C, 'Packages', 'POST DEMO Laser package (6 sessions, 180 days)', 'Package saved', async () => {
  demo.package = await create(admin, '/clinic/packages', { name: 'DEMO Laser Hair Removal ×6', description: FICTIONAL, sessions_count: 6, validity_days: 180, price: 30000, show_on_website: false, status: 'active' })
  return ok(demo.package?.uuid, `${demo.package?.name}, Rs ${demo.package?.price}`)
})

// ---------- Patients ----------
const FIRST = ['Aliya', 'Bisma', 'Chandni', 'Dania', 'Erum', 'Fareeha', 'Ghazala', 'Huma', 'Iman', 'Jaweria', 'Kiran', 'Lubna', 'Mehak', 'Noreen', 'Omaira',
  'Parveen', 'Qurat', 'Rida', 'Shazia', 'Tahira', 'Uzma', 'Varisha', 'Wajiha', 'Yasmin', 'Zoya', 'Arham', 'Bilal', 'Danish', 'Fahad', 'Hamza']
demo.patients = []
await step(C, 'Patients: register 30', 'POST /clinic/patients × 30 (as reception) with DOB, allergies, history — fictional', '30 patients, each with a file number', async () => {
  for (const [i, first] of FIRST.entries()) {
    demo.patients.push(await create(reception, '/clinic/patients', {
      name: `${first} ${pick(['Ahmed', 'Raza', 'Sheikh', 'Mirza', 'Bukhari', 'Anjum'], i)}`, phone: `0345${String(8800000 + i)}`, email: `demo.patient${i}@example.test`,
      gender: i >= 25 ? 'male' : 'female', date_of_birth: `${1975 + (i % 30)}-0${1 + (i % 9)}-1${i % 9}`, city: pick(['Depalpur', 'Okara', 'Lahore'], i),
      address: `Street ${i + 3}, Model Town`, allergies: i % 4 === 0 ? 'DEMO: none known' : i % 4 === 1 ? 'DEMO: penicillin (fictional)' : null,
      medical_history: FICTIONAL, skin_type: pick(['oily', 'dry', 'combination', 'normal', 'sensitive'], i), notes: 'DEMO DATA', status: 'active',
    }))
  }
  return ok(demo.patients.length === 30 && demo.patients.every((p) => p.mrn), `${demo.patients.length} patients, file numbers ${demo.patients[0].mrn}…${demo.patients.at(-1).mrn}`)
})
await step(C, 'Patients: search, open, edit, duplicate', 'Search by phone; open; edit city; register the same phone again', 'Found, edited; a shared phone gets its own file number', async () => {
  const p = demo.patients[4]
  const found = await api(reception, 'GET', `/clinic/patients?search=${p.phone}`)
  const shown = await api(reception, 'GET', `/clinic/patients/${p.uuid}`)
  const put = await api(reception, 'PUT', `/clinic/patients/${p.uuid}`, { name: p.name, phone: p.phone, city: 'Lahore', gender: 'female', status: 'active' })
  const dup = await api(reception, 'POST', '/clinic/patients', { name: 'Copy', phone: p.phone })
  // A phone may be shared (a mother and her children): each patient still gets a file number of their own. Whether to warn is the clinic's call (QA report).
  return ok(found.data?.[0]?.uuid === p.uuid && shown.status === 200 && put.data?.city === 'Lahore' && dup.status === 201 && dup.data?.mrn !== p.mrn, `search ${found.data?.length}, open ${shown.status}, city ${put.data?.city}; same phone → ${dup.status}, own file no. ${dup.data?.mrn}`)
})
await step(C, 'Patients: validation & pagination', 'POST with no phone; GET page 2 of 10', '422; ten on page 2', async () => {
  const bad = await api(reception, 'POST', '/clinic/patients', { name: 'No Phone' })
  const page = await api(reception, 'GET', '/clinic/patients?per_page=10&page=2')
  return ok(bad.status === 422 && page.data?.length === 10, `no phone ${bad.status}; page 2: ${page.data?.length} rows, total ${page.body?.meta?.total ?? page.body?.data?.total}`)
})

// ---------- Appointments ----------
demo.appointments = []
await step(C, 'Doctor appointments: 25', 'POST /clinic/appointments × 25: consultations, treatments, follow-ups; past and coming', '25 appointments with patient, doctor, type', async () => {
  const types = ['consultation', 'treatment', 'follow_up']
  for (let i = 0; i < 25; i++) {
    const type = pick(types, i)
    demo.appointments.push(await create(reception, '/clinic/appointments', {
      patient_uuid: pick(demo.patients, i).uuid, staff_uuid: pick(doctors(), i).uuid, treatment_uuid: type === 'treatment' ? pick(demo.treatments, i).uuid : null,
      type, scheduled_at: at(i < 12 ? -(i % 6) - 1 : (i % 6) + 1, 10 + (i % 7), i % 2 ? 30 : 0), duration_minutes: 30, status: 'pending', notes: 'DEMO DATA',
    }))
  }
  return ok(demo.appointments.length === 25, `${demo.appointments.length} appointments`)
})
await step(C, 'Doctor appointments: statuses', 'Mark 10 completed, 4 cancelled, 3 no-show, 4 confirmed; 4 stay pending', 'Each status saved', async () => {
  const plan = (i) => (i < 10 ? 'completed' : i < 14 ? 'cancelled' : i < 17 ? 'no_show' : i < 21 ? 'confirmed' : 'pending')
  const fails = []
  for (const [i, a] of demo.appointments.entries()) {
    const status = plan(i)
    if (status === 'pending') continue
    const r = await api(reception, 'PUT', `/clinic/appointments/${a.uuid}`, { patient_uuid: a.patient.uuid, staff_uuid: a.staff?.uuid, treatment_uuid: a.treatment?.uuid ?? null, type: a.type, scheduled_at: a.scheduled_at, duration_minutes: 30, status, notes: a.notes })
    if (r.status !== 200) fails.push(`${status} ${r.status} ${JSON.stringify(r.body?.errors ?? r.body?.message).slice(0, 100)}`)
  }
  const counts = {}
  for (const a of demo.appointments) {
    const s = (await api(reception, 'GET', `/clinic/appointments/${a.uuid}`)).data?.status
    counts[s] = (counts[s] ?? 0) + 1
  }
  return ok(fails.length === 0 && counts.completed === 10 && counts.no_show === 3 && counts.pending === 4, `${JSON.stringify(counts)}${fails.length ? ` failures: ${fails.slice(0, 2).join(' | ')}` : ''}`)
})

// ---------- Pharmacy stock ----------
const CATS = ['Tablets', 'Capsules', 'Syrups', 'Creams', 'Ointments', 'Injections', 'Skincare Products', 'Medical Supplies']
// [name, category, selling price of the usual pack, its cost] — the pack below depends on the category.
const MEDS = [
  ['DEMO Cetirizine 10mg', 'Tablets', 180, 120], ['DEMO Doxycycline 100mg', 'Capsules', 420, 300], ['DEMO Azithromycin 250mg', 'Capsules', 520, 380],
  ['DEMO Isotretinoin 20mg', 'Capsules', 3800, 2900], ['DEMO Biotin 5000mcg', 'Tablets', 1500, 1000], ['DEMO Zinc Syrup 120ml', 'Syrups', 350, 230],
  ['DEMO Antihistamine Syrup 60ml', 'Syrups', 280, 190], ['DEMO Tretinoin 0.025% Cream', 'Creams', 1250, 850], ['DEMO Adapalene 0.1% Gel', 'Creams', 1400, 950],
  ['DEMO Hydroquinone 4% Cream', 'Creams', 1100, 700], ['DEMO Azelaic Acid 20% Cream', 'Creams', 1650, 1100], ['DEMO Clindamycin 1% Gel', 'Creams', 650, 420],
  ['DEMO Mometasone 0.1% Ointment', 'Ointments', 520, 350], ['DEMO Fusidic Acid Ointment', 'Ointments', 480, 310], ['DEMO Mupirocin 2% Ointment', 'Ointments', 560, 360],
  ['DEMO Tranexamic Acid Injection', 'Injections', 900, 600], ['DEMO Vitamin C Injection', 'Injections', 750, 480], ['DEMO Glutathione Injection', 'Injections', 2800, 2000],
  ['DEMO Sunscreen SPF 50 Gel', 'Skincare Products', 2200, 1500], ['DEMO Niacinamide 10% Serum', 'Skincare Products', 1900, 1250], ['DEMO Gentle Cleanser 200ml', 'Skincare Products', 1600, 1050],
  ['DEMO Ceramide Moisturiser', 'Skincare Products', 2400, 1600], ['DEMO Salicylic Face Wash', 'Skincare Products', 1300, 850], ['DEMO Hyaluronic Serum', 'Skincare Products', 2100, 1400],
  ['DEMO Sterile Gauze', 'Medical Supplies', 150, 80], ['DEMO Microneedling Tips (5)', 'Medical Supplies', 2500, 1700], ['DEMO Disposable Gloves (100)', 'Medical Supplies', 1200, 800],
  ['DEMO Alcohol Swabs (100)', 'Medical Supplies', 450, 280], ['DEMO Numbing Cream 30g', 'Creams', 1800, 1200], ['DEMO Silicone Scar Gel', 'Creams', 2600, 1750],
]
const r2 = (n) => Math.round(n * 100) / 100
/** Each kind's packs: tablets by the tablet, strip of 10 and box of 100; a syrup by the bottle (bought by the carton of 12)… */
const packing = (category, price, cost) => {
  switch (category) {
    case 'Tablets': return { base: 'tablet', form: 'tablet', price: r2(price / 10), cost: r2(cost / 10), units: [{ name: 'Strip', base_quantity: 10, price }, { name: 'Box', base_quantity: 100, price: r2(price * 9.5), cost_price: cost * 10, is_purchase_unit: true }], buy: 'Box', perBuy: 100 }
    case 'Capsules': return { base: 'capsule', form: 'capsule', price: r2(price / 10), cost: r2(cost / 10), units: [{ name: 'Strip', base_quantity: 10, price }, { name: 'Box', base_quantity: 30, price: r2(price * 2.9), cost_price: cost * 3, is_purchase_unit: true }], buy: 'Box', perBuy: 30 }
    case 'Syrups': return { base: 'bottle', form: 'syrup', price, cost, units: [{ name: 'Carton', base_quantity: 12, price: null, cost_price: cost * 12, is_purchase_unit: true }], buy: 'Carton', perBuy: 12 }
    case 'Injections': return { base: 'vial', form: 'injection', price, cost, units: [{ name: 'Box', base_quantity: 5, price: r2(price * 4.8), cost_price: cost * 5, is_purchase_unit: true }], buy: 'Box', perBuy: 5 }
    case 'Creams': case 'Ointments': return { base: 'tube', form: category === 'Creams' ? 'cream' : 'ointment', price, cost, units: [{ name: 'Box', base_quantity: 10, price: null, cost_price: cost * 10, is_purchase_unit: true }], buy: 'Box', perBuy: 10 }
    default: return { base: category === 'Medical Supplies' ? 'pack' : 'piece', form: 'other', price, cost, units: [{ name: 'Carton', base_quantity: 6, price: null, cost_price: cost * 6, is_purchase_unit: true }], buy: 'Carton', perBuy: 6 }
  }
}
demo.meds = []
demo.suppliers = []
await step(P, 'Suppliers', 'POST /clinic/suppliers × 3 (one with an opening balance)', 'Three suppliers; a duplicate name refused', async () => {
  for (const [i, name] of ['DEMO Medi Traders', 'DEMO Derma Distributors', 'DEMO Care Supplies'].entries()) {
    demo.suppliers.push(await create(pharmacist, '/clinic/suppliers', { name, contact_person: pick(['Asif', 'Naeem', 'Sobia'], i), phone: `0300${String(5500000 + i)}`, opening_balance: i === 2 ? 15000 : 0, status: 'active', notes: 'DEMO DATA' }))
  }
  const dup = await api(pharmacist, 'POST', '/clinic/suppliers', { name: 'DEMO Medi Traders', status: 'active' })
  return ok(demo.suppliers.length === 3 && dup.status === 422, `${demo.suppliers.map((s) => s.name).join(', ')}; duplicate ${dup.status}`)
})
await step(P, 'Medicine inventory: 30 items with packs', 'POST /clinic/products × 30: generic, strength, form, base unit, packs with their own prices (tablet/strip/box, bottle, tube, vial/box…)', '30 items, each with its packs', async () => {
  for (const [i, [name, category, price, cost]] of MEDS.entries()) {
    const p = packing(category, price, cost)
    demo.meds.push(await create(admin, '/clinic/products', {
      type: category === 'Skincare Products' || category === 'Medical Supplies' ? 'product' : 'pharmacy', name, generic_name: name.replace('DEMO ', '').replace(/ \d.*$/, ''),
      strength: (name.match(/\d+(\.\d+)?(mg|mcg|%)/) ?? [null])[0], dosage_form: p.form, sku: `DEMO-RX-${String(i + 1).padStart(3, '0')}`, barcode: `899${String(1000000 + i)}`, category,
      base_unit: p.base, price: p.price, cost_price: p.cost, mrp: r2(p.price * 1.2), low_stock_threshold: 3, status: 'active',
      requires_prescription: ['Capsules', 'Injections'].includes(category) || /Tretinoin|Hydroquinone|Isotretinoin|Mometasone/.test(name), units: p.units, description: 'DEMO DATA',
    }))
    demo.meds.at(-1).pack = p
  }
  const forms = [...new Set(demo.meds.map((m) => m.base_unit))]
  return ok(demo.meds.length === 30 && demo.meds.every((m) => m.units.length >= 1), `${demo.meds.length} items in ${CATS.length} categories; counted in ${forms.join(', ')}`)
})
const med = (part) => demo.meds.find((m) => m.name.includes(part))
const packOf = (m, name) => m.units.find((u) => u.name === name)
demo.purchases = []
await step(P, 'Purchases into batches', '4 supplier invoices: each line in its purchase pack with a batch and expiry (3 near expiry, 3 low, Cetirizine in two batches at two prices)', 'Stock in base units; batches; cost per base unit', async () => {
  const today = iso(days(0))
  const line = (m, packages, batch, expires, price) => ({ product_uuid: m.uuid, unit_uuid: packOf(m, m.pack.buy)?.uuid ?? null, packages, price_per_package: price ?? m.pack.cost * m.pack.perBuy, batch_number: batch, manufactured_on: iso(days(-60)), expires_on: expires })
  const groups = [[0, ['Tablets', 'Capsules']], [1, ['Creams', 'Ointments', 'Injections']], [2, ['Syrups', 'Skincare Products', 'Medical Supplies']]]
  for (const [s, cats] of groups) {
    const items = demo.meds.map((m, i) => [m, i]).filter(([m, i]) => cats.includes(MEDS[i][1]) && ![3, 16, 7, 9, 13].includes(i))
      .map(([m, i]) => line(m, 1 + (i % 3), `DEMO-B${i + 1}-A`, [5, 12, 20].includes(i) ? iso(days(20)) : iso(days(300 + i * 5))))
    demo.purchases.push(await create(pharmacist, '/clinic/purchases', { supplier_uuid: demo.suppliers[s].uuid, supplier_invoice_no: `DEMO-INV-${101 + s}`, purchased_on: today, items, paid_amount: s === 0 ? 5000 : 0, method: 'bank_transfer', notes: 'DEMO DATA' }))
  }
  // A second batch of Cetirizine at a new price, expiring later; and small buys that leave three items low.
  const cet = med('Cetirizine')
  demo.purchases.push(await create(pharmacist, '/clinic/purchases', {
    supplier_uuid: demo.suppliers[0].uuid, supplier_invoice_no: 'DEMO-INV-104', purchased_on: today,
    items: [line(cet, 2, 'DEMO-B1-B', iso(days(500)), cet.pack.cost * 100 + 300), ...[7, 9, 13].map((i) => ({ product_uuid: demo.meds[i].uuid, unit_uuid: null, packages: 2, price_per_package: demo.meds[i].pack.cost, batch_number: `DEMO-B${i + 1}-S`, expires_on: iso(days(200)) }))],
  }))
  const shown = (await api(admin, 'GET', `/clinic/products/${cet.uuid}`)).data
  return ok(demo.purchases.length === 4 && shown.batches.length === 2 && shown.stock_quantity === 300, `${demo.purchases.length} purchases (${demo.purchases.map((p) => `${p.number} Rs ${p.total}`).join(', ')}); Cetirizine ${shown.stock_quantity} tablets in ${shown.batches.length} batches, cost ${shown.cost_price}/tablet`)
})
await step(P, 'Expired stock on record', 'Opening stock already past its expiry for Isotretinoin and Vitamin C', 'Recorded, flagged expired, never sellable', async () => {
  for (const part of ['Isotretinoin', 'Vitamin C']) {
    const r = await api(pharmacist, 'POST', `/clinic/products/${med(part).uuid}/stock`, { type: 'opening', change: 20, batch_number: 'DEMO-OLD', expires_on: iso(days(-10)), note: 'DEMO found on the shelf' })
    if (r.status !== 200) throw new Error(`${part}: ${r.status} ${JSON.stringify(r.body?.errors ?? r.body?.message)}`)
  }
  const iso2 = (await api(admin, 'GET', `/clinic/products/${med('Isotretinoin').uuid}`)).data
  return ok(iso2.is_expired && iso2.sellable_quantity === 0 && iso2.expired_quantity === 20, `Isotretinoin: ${iso2.stock_quantity} on the shelf, ${iso2.sellable_quantity} sellable, expired ${iso2.is_expired}`)
})
await step(P, 'Medicine inventory: flags', 'GET /clinic/products?low=1 and the expiry flags', 'Low stock listed; expired and near-expiry flagged', async () => {
  const low = await api(admin, 'GET', '/clinic/products?low=1&per_page=100')
  const all = (await api(admin, 'GET', '/clinic/products?per_page=100&search=DEMO')).data ?? []
  const expired = all.filter((p) => p.is_expired).length
  const soon = all.filter((p) => p.expires_soon).length
  return ok((low.data?.length ?? 0) >= 3 && expired === 2 && soon === 3, `low ${low.data?.length}, expired ${expired}, expiring within 30 days ${soon}`)
})
await step(P, 'Supplier payment and balance', 'Pay part of an invoice; check what is owed', 'Paid down; balance = purchases − returns − payments (+ opening)', async () => {
  const po = demo.purchases[1]
  const pay = await api(pharmacist, 'POST', `/clinic/purchases/${po.uuid}/payments`, { amount: 2000, method: 'cash', reference: 'DEMO receipt' })
  const over = await api(pharmacist, 'POST', `/clinic/purchases/${po.uuid}/payments`, { amount: Number(po.total), method: 'cash' })
  const s = (await api(pharmacist, 'GET', `/clinic/suppliers/${demo.suppliers[1].uuid}`)).data
  return ok(pay.status === 200 && over.status === 422 && Number(s.balance) === Number(po.total) - 2000, `paid 2,000 of ${po.total}; over-payment ${over.status}; owed ${s.balance}`)
})
await step(P, 'Purchase return', 'Send 1 box (30 capsules) of Doxycycline back to the supplier', 'Off its batch; the purchase and balance drop by its cost', async () => {
  const dox = med('Doxycycline')
  const po = demo.purchases[0]
  const item = po.items.find((it) => it.product.uuid === dox.uuid)
  const before = (await api(admin, 'GET', `/clinic/products/${dox.uuid}`)).data.stock_quantity
  const r = await api(pharmacist, 'POST', `/clinic/purchases/${po.uuid}/returns`, { reason: 'DEMO: damaged carton', items: [{ purchase_item_id: item.id, base_quantity: 30 }] })
  const after = (await api(admin, 'GET', `/clinic/products/${dox.uuid}`)).data.stock_quantity
  return ok(r.status === 200 && after === before - 30 && Number(r.data.returned_amount) === Math.round(30 * Number(item.cost_per_base) * 100) / 100, `${before}→${after} capsules; returned ${r.data?.returned_amount}`)
})
await step(P, 'Stock adjustment & no negative stock', 'Damaged −1 (with a reason), without a reason, then −999', '−1 saved; no reason and −999 refused', async () => {
  const m = med('Gauze')
  const a = await api(pharmacist, 'POST', `/clinic/products/${m.uuid}/stock`, { type: 'damaged', change: -1, note: 'DEMO damaged pack' })
  const noReason = await api(pharmacist, 'POST', `/clinic/products/${m.uuid}/stock`, { type: 'damaged', change: -1 })
  const b = await api(pharmacist, 'POST', `/clinic/products/${m.uuid}/stock`, { type: 'adjustment', change: -999, note: 'DEMO' })
  Object.assign(m, a.data ?? {})
  return ok(a.status === 200 && noReason.status === 422 && b.status === 422, `−1 ${a.status} (now ${a.data?.stock_quantity}); no reason ${noReason.status}; −999 ${b.status}`)
})
await step(P, 'Selling by the pack', 'A bill of 2 strips + 3 tablets of Cetirizine, first expiry first', '23 tablets off the batch expiring first', async () => {
  const cet = med('Cetirizine')
  const before = (await api(admin, 'GET', `/clinic/products/${cet.uuid}`)).data
  const inv = await create(counter, '/clinic/invoices', { idempotency_key: crypto.randomUUID(), items: [{ kind: 'product', uuid: cet.uuid, unit_uuid: packOf(cet, 'Strip').uuid, quantity: 2 }, { kind: 'product', uuid: cet.uuid, quantity: 3 }], paid_amount: 2 * 180 + 3 * 18, method: 'cash' })
  const after = (await api(admin, 'GET', `/clinic/products/${cet.uuid}`)).data
  const first = before.batches[0].batch_number
  return ok(after.stock_quantity === before.stock_quantity - 23 && after.batches.find((b) => b.batch_number === first).quantity === before.batches[0].quantity - 23, `${inv.number} Rs ${inv.total}: ${before.stock_quantity}→${after.stock_quantity} tablets, from ${first}`)
})

// ---------- Medical records ----------
demo.consultations = []
await step(C, 'Medical records: consultations with prescriptions', 'As a doctor: 12 consultations (complaint, findings, diagnosis, plan), 8 with medicines from the pharmacy', 'Saved and on the patient', async () => {
  for (let i = 0; i < 12; i++) {
    const p = demo.patients[i]
    const m = pick([med('Tretinoin'), med('Clindamycin'), med('Cetirizine'), med('Adapalene')], i)
    const medicines = i < 8 ? [{ product_uuid: m.uuid, unit_uuid: m.units.find((u) => u.name === 'Strip')?.uuid ?? null, quantity: 1 + (i % 2), dosage: 'DEMO: as directed (fictional)' }, ...(i % 3 === 0 ? [{ name: 'DEMO outside medicine (fictional)', quantity: 1, dosage: 'DEMO' }] : [])] : []
    demo.consultations.push(await create(doctor, '/clinic/consultations', {
      patient_uuid: p.uuid, staff_uuid: pick(doctors(), i).uuid, consulted_at: at(-(i % 6) - 1, 11, 0), status: 'completed',
      complaint: `DEMO complaint #${i + 1} (fictional)`, findings: FICTIONAL, diagnosis: `DEMO diagnosis #${i + 1} (fictional)`, plan: 'DEMO plan: review in 4 weeks.', prescription: FICTIONAL, medicines,
    }))
  }
  const byPatient = await api(doctor, 'GET', `/clinic/consultations?patient=${demo.patients[0].uuid}`)
  return ok(demo.consultations.length === 12 && byPatient.data?.length >= 1, `${demo.consultations.length} consultations, ${demo.consultations.reduce((n, c) => n + c.medicines.length, 0)} medicines prescribed; patient 1's file: ${byPatient.data?.length}`)
})
await step(C, 'Medical records: assessments, sessions, follow-ups', 'Skin assessments × 5, treatment sessions × 4, follow-ups × 6', 'Saved and listed', async () => {
  for (let i = 0; i < 5; i++) await create(doctor, '/clinic/assessments', { patient_uuid: demo.patients[i].uuid, staff_uuid: doctors()[0].uuid, assessed_at: at(-i - 1, 12), skin_type: pick(['oily', 'dry', 'combination'], i), fitzpatrick: pick(['III', 'IV', 'V'], i), concerns: FICTIONAL, recommendations: FICTIONAL })
  for (let i = 0; i < 4; i++) await create(doctor, '/clinic/sessions', { patient_uuid: demo.patients[i + 2].uuid, staff_uuid: doctors()[2].uuid, treatment_uuid: pick(demo.treatments, i).uuid, performed_at: at(-i - 1, 15), area: 'DEMO face', notes: FICTIONAL, status: 'completed' })
  for (let i = 0; i < 6; i++) await create(doctor, '/clinic/follow-ups', { patient_uuid: demo.patients[i].uuid, staff_uuid: doctors()[i % 2].uuid, due_on: iso(days(7 + i)), reason: 'DEMO review (fictional)', status: 'pending' })
  const counts = await Promise.all(['assessments', 'sessions', 'follow-ups'].map(async (r) => (await api(doctor, 'GET', `/clinic/${r}?search=&per_page=50`)).body?.meta?.total ?? (await api(doctor, 'GET', `/clinic/${r}?per_page=50`)).data?.length))
  return ok(counts.every((n) => n >= 4), `assessments ${counts[0]}, sessions ${counts[1]}, follow-ups ${counts[2]}`)
})
await step(C, 'Medical privacy', 'The counter (a POS login) asks for consultations and assessments', '403: nothing medical reaches the till', async () => {
  const a = await api(counter, 'GET', '/clinic/consultations')
  const b = await api(counter, 'GET', '/clinic/assessments')
  return ok(a.status === 403 && b.status === 403, `consultations ${a.status}, assessments ${b.status}`)
})

// ---------- Billing ----------
demo.invoices = []
const bill = async (token, patient, items, over = {}) => {
  const r = await api(token, 'POST', '/clinic/invoices', { idempotency_key: crypto.randomUUID(), patient_uuid: patient?.uuid ?? null, items, paid_amount: 0, ...over })
  if (r.status !== 201) throw new Error(`${r.status} ${JSON.stringify(r.body?.errors ?? r.body?.message).slice(0, 200)}`)
  demo.invoices.push(r.data)
  return r.data
}
await step(C, 'Billing: 20 bills', 'At the counter: consultations, single and several treatments, a package, discounts, full and part payments, every method', '20 invoices, totals worked out by the server', async () => {
  const methods = ['cash', 'card', 'bank_transfer', 'online']
  for (let i = 0; i < 20; i++) {
    const p = demo.patients[i + 5]
    const items = i % 5 === 0
      ? [{ kind: 'consultation', description: 'Consultation (DEMO)', unit_price: 2500, quantity: 1 }]
      : i % 5 === 4 ? [{ kind: 'package', uuid: demo.package.uuid, quantity: 1 }]
        : [{ kind: 'treatment', uuid: pick(demo.treatments, i).uuid, quantity: 1 }, ...(i % 3 === 0 ? [{ kind: 'treatment', uuid: pick(demo.treatments, i + 4).uuid, quantity: 1 }] : [])]
    const draft = await api(counter, 'POST', '/clinic/invoices', { idempotency_key: crypto.randomUUID(), patient_uuid: p.uuid, items, paid_amount: 0 })
    // That first try was a real bill too; the rest of the run uses it as the "unpaid" one.
    if (draft.status !== 201) throw new Error(`#${i}: ${draft.status} ${JSON.stringify(draft.body?.errors ?? draft.body?.message).slice(0, 160)}`)
    demo.invoices.push(draft.data)
    const total = Number(draft.data.total)
    const discount = i % 4 === 1 ? 500 : 0
    const paid = i % 6 === 2 ? Math.round((total - discount) / 2) : total - discount
    if (i % 2 === 0) {
      const done = await bill(counter, p, items, { discount, paid_amount: paid, method: pick(methods, i) })
      if (Number(done.total) !== total - discount) throw new Error(`#${i} total ${done.total} ≠ ${total} − ${discount}`)
    }
  }
  return ok(demo.invoices.length >= 20, `${demo.invoices.length} invoices: ${Object.entries(demo.invoices.reduce((m, v) => ({ ...m, [v.status]: (m[v.status] ?? 0) + 1 }), {})).map(([k, v]) => `${k} ${v}`).join(', ')}`)
})
await step(C, 'Billing: collect later', 'POST /clinic/invoices/{uuid}/payments on a part-paid bill; then over-pay it', 'Settled; over-payment refused', async () => {
  const inv = demo.invoices.find((v) => v.status === 'partial')
  const due = Number(inv.total) - Number(inv.paid_amount)
  const over = await api(counter, 'POST', `/clinic/invoices/${inv.uuid}/payments`, { amount: due + 1, method: 'cash' })
  const pay = await api(counter, 'POST', `/clinic/invoices/${inv.uuid}/payments`, { amount: due, method: 'card' })
  return ok(over.status === 422 && pay.data?.status === 'paid', `due ${due}; over-pay ${over.status}; paid → ${pay.data?.status}`)
})
await step(C, 'Billing: idempotency', 'The same bill sent twice with one key', 'One invoice', async () => {
  const key = crypto.randomUUID()
  const body = { idempotency_key: key, patient_uuid: demo.patients[1].uuid, items: [{ kind: 'consultation', description: 'Consultation (DEMO)', unit_price: 2000, quantity: 1 }], paid_amount: 2000, method: 'cash' }
  const a = await api(counter, 'POST', '/clinic/invoices', body)
  const b = await api(counter, 'POST', '/clinic/invoices', body)
  return ok(a.data?.uuid && a.data.uuid === b.data?.uuid, `${a.status}/${b.status} same: ${a.data?.uuid === b.data?.uuid}`)
})
await step(C, 'Billing: permissions', 'A doctor tries to bill; the counter tries to cancel a bill', '403 for both', async () => {
  const a = await api(doctor, 'POST', '/clinic/invoices', { idempotency_key: crypto.randomUUID(), items: [{ kind: 'other', description: 'x', unit_price: 1, quantity: 1 }] })
  const b = await api(counter, 'POST', `/clinic/invoices/${demo.invoices[0].uuid}/void`, { reason: 'DEMO' })
  return ok(a.status === 403 && b.status === 403, `doctor bills ${a.status}; counter cancels ${b.status}`)
})

// ---------- Dispensing ----------
await step(P, 'Dispensing against the prescription', 'Counter: the patient’s due medicines; bill them against the prescription', 'Stock down, the prescription counts them given, unit cost kept', async () => {
  const rows = []
  for (const c of demo.consultations.filter((x) => x.medicines.some((m) => m.product))) {
    const due = (await api(counter, 'GET', `/clinic/patients/${c.patient.uuid}/medicines-due`)).data ?? []
    const give = due.filter((d) => d.product && !d.product.is_expired && d.product.stock_quantity >= d.due_base)
    if (!give.length) continue
    const before = give.map((d) => d.product.stock_quantity)
    // In the pack prescribed (strips of Cetirizine), else in base units (tubes).
    const inv = await bill(counter, c.patient, give.map((d) => ({ kind: 'product', uuid: d.product.uuid, unit_uuid: d.give_unit?.uuid ?? null, quantity: d.due, prescription_item_uuid: d.uuid })), { paid_amount: give.reduce((s, d) => s + Number(d.give_unit?.price ?? d.product.price) * d.due, 0), method: 'cash' })
    const after = (await api(counter, 'GET', `/clinic/patients/${c.patient.uuid}/medicines-due`)).data ?? []
    if (after.some((d) => give.some((g) => g.uuid === d.uuid))) throw new Error(`${c.patient.name}: still due after billing`)
    for (const [k, d] of give.entries()) {
      const now = (await api(admin, 'GET', `/clinic/products/${d.product.uuid}`)).data.stock_quantity
      if (now > before[k] - d.due_base) throw new Error(`${d.name}: stock ${before[k]} → ${now}, gave ${d.due_base}`)
    }
    rows.push(`${c.patient.name.split(' ')[0]}: ${give.length} item(s), ${inv.number}`)
  }
  return ok(rows.length >= 5, rows.join('; '))
})
await step(P, 'Direct sale (no prescription in the system)', 'A prescription-only item over the counter: without, then with “seen the prescription”', 'Refused, then sold', async () => {
  const m = med('Doxycycline')
  const items = [{ kind: 'product', uuid: m.uuid, quantity: 1 }]
  const without = await api(counter, 'POST', '/clinic/invoices', { idempotency_key: crypto.randomUUID(), items, paid_amount: 0 })
  const withRx = await bill(counter, null, items, { prescription_confirmed: true, paid_amount: Number(m.price), method: 'cash' })
  const otc = await bill(counter, null, [{ kind: 'product', uuid: med('Sunscreen').uuid, quantity: 2 }], { paid_amount: Number(med('Sunscreen').price) * 2, method: 'card' })
  return ok(without.status === 422 && withRx.status === 'paid' && otc.status === 'paid', `without ${without.status}; with ${withRx.number}; sunscreen (no prescription needed) ${otc.number}`)
})
await step(P, 'Expired and over-stock refused', 'Sell the expired Isotretinoin; sell more Hydroquinone than is left', '422 for both; stock unchanged', async () => {
  const exp = med('Isotretinoin')
  const low = med('Hydroquinone')
  const before = (await api(admin, 'GET', `/clinic/products/${low.uuid}`)).data.stock_quantity
  const a = await api(counter, 'POST', '/clinic/invoices', { idempotency_key: crypto.randomUUID(), items: [{ kind: 'product', uuid: exp.uuid, quantity: 1 }], prescription_confirmed: true })
  const b = await api(counter, 'POST', '/clinic/invoices', { idempotency_key: crypto.randomUUID(), items: [{ kind: 'product', uuid: low.uuid, quantity: before + 5 }], prescription_confirmed: true })
  const after = (await api(admin, 'GET', `/clinic/products/${low.uuid}`)).data.stock_quantity
  return ok(a.status === 422 && b.status === 422 && after === before, `expired ${a.status} (${JSON.stringify(a.body?.errors).slice(0, 80)}); over-stock ${b.status}; stock ${before}→${after}`)
})
await step(P, 'Return (bill cancelled)', 'The clinic admin cancels a medicine bill', 'Refund recorded, stock back, the medicine due again', async () => {
  const inv = demo.invoices.filter((v) => (v.items ?? []).some((it) => it.kind === 'product')).at(-1)
  const sunscreen = med('Sunscreen')
  const before = (await api(admin, 'GET', `/clinic/products/${sunscreen.uuid}`)).data.stock_quantity
  const r = await api(admin, 'POST', `/clinic/invoices/${inv.uuid}/void`, { reason: 'DEMO: returned unopened' })
  const after = (await api(admin, 'GET', `/clinic/products/${sunscreen.uuid}`)).data.stock_quantity
  const refunds = (r.data?.payments ?? []).filter((p) => p.kind === 'refund').length
  return ok(r.status === 200 && r.data?.status === 'void' && after === before + 2 && refunds >= 1, `${r.status} ${r.data?.status}; sunscreen ${before}→${after}; refunds ${refunds}`)
})

await step(P, 'Return by item (sales return)', 'Sell 3 strips of Cetirizine; 1 comes back unopened, 1 opened', 'Refund for both; only the unopened strip back on the shelf, into its batch', async () => {
  const cet = med('Cetirizine')
  const strip = cet.units.find((u) => u.name === 'Strip')
  const inv = await create(counter, '/clinic/invoices', { idempotency_key: crypto.randomUUID(), patient_uuid: demo.patients[20].uuid, items: [{ kind: 'product', uuid: cet.uuid, unit_uuid: strip.uuid, quantity: 3 }], paid_amount: 540, method: 'cash' })
  const before = (await api(admin, 'GET', `/clinic/products/${cet.uuid}`)).data.stock_quantity
  const line = inv.items[0].id
  const a = await api(admin, 'POST', `/clinic/invoices/${inv.uuid}/returns`, { reason: 'DEMO: unopened', method: 'cash', items: [{ invoice_item_id: line, quantity: 1, condition: 'resalable' }] })
  const b = await api(admin, 'POST', `/clinic/invoices/${inv.uuid}/returns`, { reason: 'DEMO: opened', method: 'cash', items: [{ invoice_item_id: line, quantity: 1, condition: 'opened' }] })
  const counterTries = await api(counter, 'POST', `/clinic/invoices/${inv.uuid}/returns`, { reason: 'DEMO x', method: 'cash', items: [{ invoice_item_id: line, quantity: 1, condition: 'resalable' }] })
  const after = (await api(admin, 'GET', `/clinic/products/${cet.uuid}`)).data.stock_quantity
  const shown = (await api(admin, 'GET', `/clinic/invoices/${inv.uuid}`)).data
  return ok(a.status === 201 && b.status === 201 && counterTries.status === 403 && after === before + 10 && shown.returned_amount === '360.00' && shown.paid_amount === '180.00', `${a.data?.return?.number} +10 tablets, ${b.data?.return?.number} not restocked; ${before}→${after}; bill returned ${shown.returned_amount}, paid now ${shown.paid_amount}; counter ${counterTries.status}`)
})
await step(P, 'All 17 pharmacy reports', 'GET /clinic/pharmacy-reports/{type} for each', 'Each answers from the records', async () => {
  const types = ['stock', 'stock-by-category', 'stock-by-batch', 'low-stock', 'expiring', 'expired', 'purchases', 'purchase-returns', 'sales', 'dispensing', 'sales-returns', 'movements', 'valuation', 'profitability', 'supplier-outstanding', 'daily-sales', 'monthly-sales']
  const out = []
  for (const t of types) {
    const r = await api(admin, 'GET', `/clinic/pharmacy-reports/${t}?from=${iso(days(-31))}&to=${iso(days(0))}`)
    if (r.status !== 200) throw new Error(`${t}: ${r.status}`)
    out.push(`${t} ${r.data.rows.length}`)
  }
  const expired = (await api(admin, 'GET', '/clinic/pharmacy-reports/expired')).data
  return ok(out.length === 17 && expired.rows.length === 2, out.join(', '))
})

// ---------- Expenses ----------
await step(C, 'Clinic expenses', 'POST /clinic/expenses × 4', 'Saved', async () => {
  for (const [i, [title, amount]] of [['DEMO Clinic rent', 120000], ['DEMO Laser machine service', 25000], ['DEMO Electricity', 31000], ['DEMO Consumables', 9000]].entries()) {
    await create(admin, '/clinic/expenses', { title, category: pick(['Rent', 'Maintenance', 'Utilities', 'Supplies'], i), amount, spent_on: iso(days(-i - 1)), method: i % 2 ? 'bank_transfer' : 'cash', notes: 'DEMO DATA' })
  }
  return ok(true, '4 expenses')
})

// ---------- Reports ----------
await step(P, 'Pharmacy reports', 'GET /clinic/reports (this month)', 'Medicine sales, cost, profit, purchases, shelf value, expiry, prescriptions', async () => {
  const r = await api(admin, 'GET', `/clinic/reports?from=${iso(days(-31))}&to=${iso(days(0))}`)
  const s = r.data?.stock
  return ok(r.status === 200 && s?.medicines?.sales > 0 && s?.purchases?.amount > 0 && s?.on_hand?.value_at_cost > 0 && s?.on_hand?.expired === 2 && s?.prescriptions?.given_in_full >= 5,
    `medicines ${JSON.stringify(s?.medicines)}; purchases ${JSON.stringify(s?.purchases)}; shelf at cost ${s?.on_hand?.value_at_cost}, at price ${s?.on_hand?.value_at_price}, low ${s?.on_hand?.low}, expired ${s?.on_hand?.expired}, soon ${s?.on_hand?.expiring_soon}; prescriptions ${JSON.stringify(s?.prescriptions)}`)
})
await step(C, 'Clinic reports & dashboard', 'GET /clinic/reports and /clinic/dashboard', 'Received, billed, outstanding, net and the day', async () => {
  const r = await api(admin, 'GET', `/clinic/reports?from=${iso(days(-31))}&to=${iso(days(0))}`)
  const d = await api(admin, 'GET', '/clinic/dashboard')
  return ok(r.status === 200 && d.status === 200 && r.data.invoices >= 20, `received ${r.data?.revenue}, billed ${r.data?.billed}, outstanding ${r.data?.outstanding}, expenses ${r.data?.expenses}, net ${r.data?.net}, invoices ${r.data?.invoices}; dashboard ${d.status}`)
})
await step(C, 'Patient history', 'Open a patient’s consultations, invoices and medicines given', 'The file shows the visits, bills and dispensing', async () => {
  const p = demo.consultations[0].patient
  const inv = await api(admin, 'GET', `/clinic/invoices?patient=${p.uuid}`)
  const con = await api(admin, 'GET', `/clinic/consultations?patient=${p.uuid}`)
  const given = (con.data ?? []).flatMap((c) => c.medicines).filter((m) => m.dispensed_quantity > 0).length
  return ok(inv.data?.length >= 1 && con.data?.length >= 1, `${inv.data?.length} invoice(s), ${con.data?.length} consultation(s), ${given} medicine(s) given`)
})

save('clinic')
