// Medicines from the doctor to the counter, end to end: the doctor prescribes a
// pharmacy medicine in the consultation, the till shows it under the patient
// and bills it against that prescription (no "I have seen the prescription"
// tick), and afterwards the prescription, the stock and the report agree.
import { expect, test } from '@playwright/test'
import { URLS, USERS } from '../support/config.mjs'
import { apiLogin, layoutFaults, watchPage } from '../support/helpers.js'

test.describe.configure({ mode: 'serial' })

const call = async (request, token, method, path, data) => {
  const r = await request.fetch(`${URLS.api}${path}`, { method, data, headers: { Accept: 'application/json', Authorization: `Bearer ${token}` } })
  return { status: r.status(), body: await r.json().catch(() => null) }
}
const RUN = Date.now() % 100000
const MEDICINE = `E2E Azelaic gel ${RUN}`
const PATIENT = `E2E Rx Patient ${RUN}`
const state = {}

test('setup: a medicine with 5 in stock, a patient, and the doctor prescribing 2 of it', async ({ request }) => {
  state.admin = await apiLogin(request, USERS.clinicAdmin)
  const medicine = await call(request, state.admin, 'POST', '/clinic/products', {
    type: 'pharmacy', name: MEDICINE, price: 900, cost_price: 600, low_stock_threshold: 1, status: 'active', requires_prescription: true, opening_stock: 5,
  })
  expect(medicine.status, JSON.stringify(medicine.body)).toBe(201)
  state.medicine = medicine.body.data
  const patient = await call(request, state.admin, 'POST', '/clinic/patients', { name: PATIENT, phone: `0302${String(RUN).padStart(7, '0')}` })
  expect(patient.status, JSON.stringify(patient.body)).toBe(201)
  state.patient = patient.body.data

  const doctor = await apiLogin(request, USERS.doctor)
  const consultation = await call(request, doctor, 'POST', '/clinic/consultations', {
    patient_uuid: state.patient.uuid, consulted_at: new Date().toISOString().slice(0, 16).replace('T', ' '), complaint: 'Redness on the cheeks', status: 'completed',
    medicines: [{ product_uuid: state.medicine.uuid, quantity: 2, dosage: 'Thin layer twice a day' }],
  })
  expect(consultation.status, JSON.stringify(consultation.body)).toBe(201)
  expect(consultation.body.data.medicines[0].name).toBe(MEDICINE)
})

test('the till shows the prescription under the patient and bills it against it', async ({ page }) => {
  const watch = watchPage(page)
  // Signed in by the API's token (the browser build keeps its session in localStorage): the
  // other till tests have used this account's sign-ins for the minute (5 a minute).
  const token = await apiLogin(page.request, USERS.counter, { pos: true })
  await page.goto(URLS.pos)
  await page.evaluate((t) => localStorage.setItem('pos_dev_session', JSON.stringify({ token: t })), token)
  await page.reload()
  await page.getByRole('tab', { name: 'Skin Clinic' }).click()
  await expect(page.getByPlaceholder(/Search the whole price list/)).toBeVisible({ timeout: 30000 })

  const aside = page.locator('aside').last()
  await aside.getByLabel('Find a patient').fill(PATIENT)
  await aside.getByRole('button', { name: new RegExp(PATIENT) }).first().click()

  // The doctor's prescription: the medicine, how to take it, how many are due.
  const panel = aside.getByRole('region', { name: "Doctor's prescription" })
  await expect(panel).toContainText(MEDICINE)
  await expect(panel).toContainText('Thin layer twice a day')
  await expect(panel).toContainText('2 to give')
  expect(await layoutFaults(page)).toEqual([])
  await panel.getByRole('button', { name: `Add ${MEDICINE} to the bill` }).click()
  await expect(panel).toContainText('On the bill')
  await expect(page.getByLabel(`Quantity of ${MEDICINE}`)).toHaveValue('2')
  await expect(aside).toContainText('prescribed: Thin layer twice a day')
  // The doctor's own prescription needs no "seen it" tick.
  await expect(page.getByText('I have seen the prescription.')).toHaveCount(0)

  await expect(aside).toContainText(/Total\s*Rs\s1,800/)
  await aside.getByRole('button', { name: /^Charge/ }).click()
  await expect(page.getByText(/Bill saved/i).first()).toBeVisible({ timeout: 30000 })
  expect(await page.locator('main').innerText()).toContain(MEDICINE)
  expect(watch.problems()).toEqual([])
})

test('the prescription, the stock and the report agree with the till', async ({ request }) => {
  const due = await call(request, state.admin, 'GET', `/clinic/patients/${state.patient.uuid}/medicines-due`)
  expect(due.body.data).toEqual([])
  const medicine = await call(request, state.admin, 'GET', `/clinic/products/${state.medicine.uuid}`)
  expect(medicine.body.data.stock_quantity).toBe(3)

  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Karachi' })
  const report = await call(request, state.admin, 'GET', `/clinic/reports?from=${today}&to=${today}`)
  expect(report.status).toBe(200)
  // Other tests sell medicines today too: this sale's 1,800 and its 1,200 cost are in there.
  expect(report.body.data.stock.medicines.sales).toBeGreaterThanOrEqual(1800)
  expect(report.body.data.stock.medicines.cost).toBeGreaterThanOrEqual(1200)
  expect(report.body.data.stock.prescriptions.given_in_full).toBeGreaterThanOrEqual(1)
})
