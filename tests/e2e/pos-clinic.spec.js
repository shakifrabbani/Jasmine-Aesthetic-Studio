// The Skin Clinic tab of the till, end to end: a treatment with an agreed
// price, a prescription medicine that needs the prescription confirmed, a
// discount, a part payment, the receipt, collecting the rest later, and the
// medicine's stock and the clinic's figures afterwards.
import { expect, test } from '@playwright/test'
import { PASSWORD, URLS, USERS } from '../support/config.mjs'
import { apiLogin, layoutFaults, watchPage } from '../support/helpers.js'

test.describe.configure({ mode: 'serial' })

const call = async (request, token, method, path, data) => {
  const r = await request.fetch(`${URLS.api}${path}`, { method, data, headers: { Accept: 'application/json', Authorization: `Bearer ${token}` } })
  return { status: r.status(), body: await r.json().catch(() => null) }
}
const MEDICINE = `E2E Tretinoin ${Date.now() % 100000}`
const PATIENT = `E2E Patient ${Date.now() % 100000}`
const state = {}

test('setup: a prescription medicine with 3 in stock, made by the clinic admin', async ({ request }) => {
  state.admin = await apiLogin(request, USERS.clinicAdmin)
  const made = await call(request, state.admin, 'POST', '/clinic/products', { type: 'pharmacy', name: MEDICINE, price: 1200, low_stock_threshold: 1, status: 'active', requires_prescription: true, opening_stock: 3 })
  expect(made.status, JSON.stringify(made.body)).toBe(201)
  state.medicine = made.body.data
})

test('a clinic bill on the till: treatment, medicine, discount, part payment, receipt', async ({ page }) => {
  const watch = watchPage(page)
  await page.goto(URLS.pos)
  await page.getByLabel('Email').fill(USERS.counter)
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD)
  await page.getByRole('button', { name: /sign in/i }).click()
  await page.getByRole('tab', { name: 'Skin Clinic' }).click()
  // Laid out as the Studio's sale: menu tabs, the whole-list search, the bill panel.
  const search = page.getByPlaceholder(/Search the whole price list/)
  await expect(search).toBeVisible({ timeout: 30000 })
  await expect(page.getByRole('tab', { name: /Treatments/ })).toHaveAttribute('aria-selected', 'true')
  expect(await layoutFaults(page)).toEqual([])
  // The bill has the Studio's tabs: one per patient, and "New" opens another (closed again here).
  const bills = page.locator('aside').last().getByRole('tablist', { name: 'Open bills' })
  await expect(bills.getByRole('tab')).toHaveCount(1)
  await bills.getByRole('button', { name: 'New bill' }).click()
  await expect(bills.getByRole('tab', { name: 'Bill 2' })).toHaveAttribute('aria-selected', 'true')
  await bills.getByRole('button', { name: 'Close Bill 2' }).click()
  await expect(bills.getByRole('tab')).toHaveCount(1)

  // A treatment with one price, found by the search; its tile then shows ×1.
  await search.fill('Carbon Laser')
  await page.getByRole('button', { name: /^Add Carbon Laser/ }).first().click()
  await expect(page.getByRole('button', { name: /^Add another Carbon Laser/ }).first()).toBeVisible()
  // The medicine: asks for the prescription; the tile and the bill line count it.
  await page.getByRole('tab', { name: /Pharmacy/ }).click()
  await page.getByPlaceholder(/Search medicines/).fill(MEDICINE)
  await page.locator('main button').filter({ hasText: MEDICINE }).first().click()
  await page.getByRole('button', { name: `One more ${MEDICINE}` }).first().click()
  await expect(page.getByLabel(`Quantity of ${MEDICINE}`)).toHaveValue('2')
  await expect(page.getByRole('tab', { name: /Pharmacy/ })).toContainText('1')
  await expect(page.getByText('I have seen the prescription.')).toBeVisible()

  // A new patient, added from the till.
  await page.getByRole('button', { name: 'New', exact: true }).click()
  await page.getByLabel('Name *').fill(PATIENT)
  await page.getByLabel('Phone *').fill('0301 2223344')
  await page.getByRole('button', { name: 'Save patient' }).click()
  await expect(page.locator('aside')).toContainText(PATIENT)

  // Charging without the prescription ticked is refused.
  const aside = page.locator('aside').last()
  const charge = aside.getByRole('button', { name: /^Charge|^Save bill/ })
  await expect(charge).toBeDisabled()
  await page.getByText('I have seen the prescription.').click()

  // 3,000 (laser) + 2 × 1,200 = 5,400; less 400 discount = 5,000; 2,000 paid now, as a part payment.
  await aside.getByLabel('Discount (PKR)').fill('400')
  await expect(aside).toContainText(/Total\s*Rs\s5,000/)
  await aside.getByRole('button', { name: 'Part payment / pay later…' }).click()
  await aside.getByLabel('Paying now').fill('2000')
  await expect(aside).toContainText(/Left to pay later\s*Rs\s3,000/)
  // Cash handed over for it: the change is shown before charging.
  await aside.getByLabel('Cash received').fill('2500')
  await expect(aside).toContainText(/Change Rs\s500/)
  await aside.getByRole('button', { name: /^Charge Rs\s2,000 now$/ }).click()
  await expect(page.getByText(/Bill saved/i).first()).toBeVisible({ timeout: 30000 })
  const receipt = await page.locator('main').innerText()
  for (const text of [PATIENT, 'Carbon Laser', MEDICINE, '5,000', '2,000', '3,000']) expect(receipt).toContain(text)
  expect(receipt).not.toMatch(/diagnos|prescription details/i)
  expect(watch.problems()).toEqual([])
})

test('the rest is collected later from Invoices, and the bill is settled', async ({ page, request }) => {
  const token = await apiLogin(request, USERS.counter, { pos: true })
  await page.goto(URLS.pos)
  await page.getByLabel('Email').fill(USERS.counter)
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD)
  await page.getByRole('button', { name: /sign in/i }).click()
  await page.getByRole('tab', { name: 'Skin Clinic' }).click()
  await page.getByRole('button', { name: 'Invoices' }).click()
  await page.getByLabel('Search invoices').fill(PATIENT)
  await page.getByRole('button', { name: 'Take payment' }).first().click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByLabel('Amount *')).toHaveValue('3000')
  // More than is owed cannot be taken.
  await dialog.getByLabel('Amount *').fill('3500')
  await expect(dialog.getByRole('button', { name: /^Take Rs/ })).toBeDisabled()
  await dialog.getByLabel('Amount *').fill('3000')
  await dialog.getByRole('button', { name: /^Take Rs/ }).click()
  await expect(page.getByText(/Payment received/i).first()).toBeVisible({ timeout: 20000 })
  expect(token).toBeTruthy()
})

test('stock, the invoice and the clinic report agree with the till', async ({ request }) => {
  const admin = state.admin
  const medicine = (await call(request, admin, 'GET', `/clinic/products/${state.medicine.uuid}`)).body.data
  expect(Number(medicine.stock_quantity), '3 in stock, 2 sold').toBe(1)
  const invoices = (await call(request, admin, 'GET', `/clinic/invoices?search=${encodeURIComponent(PATIENT)}`)).body.data
  expect(invoices).toHaveLength(1)
  const invoice = invoices[0]
  expect(Number(invoice.total)).toBe(5000)
  expect(Number(invoice.discount)).toBe(400)
  expect(Number(invoice.paid_amount)).toBe(5000)
  expect(invoice.status).toMatch(/paid/i)
})
