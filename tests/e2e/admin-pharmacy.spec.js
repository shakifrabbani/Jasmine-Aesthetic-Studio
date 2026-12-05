// The pharmacy in the admin panel, end to end: a medicine set up through the form with its packs, a
// purchase received by the box, a strip sold from Billing through the pack chooser, and a supplier paid
// on account from Suppliers.
import { expect, test } from '@playwright/test'
import { URLS, USERS } from '../support/config.mjs'
import { adminAs, apiLogin, watchPage } from '../support/helpers.js'

test.describe.configure({ mode: 'serial' })

const call = async (request, token, method, path, data) => {
  const r = await request.fetch(`${URLS.api}${path}`, { method, data, headers: { Accept: 'application/json', Authorization: `Bearer ${token}` } })
  return { status: r.status(), body: await r.json().catch(() => null) }
}
const RUN = Date.now() % 100000
const NAME = `E2E Lorafen ${RUN}`
const SUPPLIER = `E2E Pharma Co ${RUN}`
const state = {}

test('a medicine is set up through the form, with its strip and its price', async ({ page }) => {
  const watch = watchPage(page)
  state.token = await adminAs(page, USERS.clinicAdmin)
  await page.goto(`${URLS.admin}/clinic/pharmacy`, { waitUntil: 'networkidle' })
  await page.getByRole('button', { name: /New medicine/ }).click()
  await page.getByLabel('Medicine name *').fill(NAME)
  await page.getByLabel('Generic name').fill('Loratadine')
  await page.getByLabel('Strength').fill('10mg')
  await page.getByLabel('Counted in (base unit) *').fill('tablet')
  await page.getByLabel('Price of one base unit (PKR) *').fill('5')
  await page.getByRole('button', { name: /Strip of 10/ }).click()
  // A price is suggested from the tablet's: 10 × 5.
  await page.getByRole('button', { name: /Use Rs/ }).first().click()
  await expect(page.getByLabel('Selling price').first()).toHaveValue('50')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.locator('main')).toContainText(NAME)
  await expect(page.locator('main tr', { hasText: NAME })).toContainText('Strip of 10')
  expect(watch.problems()).toEqual([])
})

test('setup: a supplier and 5 boxes of 100 received', async ({ request }) => {
  const list = await call(request, state.token, 'GET', `/clinic/products?search=${encodeURIComponent(NAME)}`)
  state.med = list.body.data[0]
  // A box of 100, bought in, added through the API.
  const units = [...state.med.units.map((u) => ({ uuid: u.uuid, name: u.name, base_quantity: u.base_quantity, price: u.price })), { name: 'Box', base_quantity: 100, price: 450, is_purchase_unit: true }]
  const saved = await call(request, state.token, 'PUT', `/clinic/products/${state.med.uuid}`, { type: 'pharmacy', name: NAME, strength: '10mg', base_unit: 'tablet', price: 5, low_stock_threshold: 5, status: 'active', units })
  expect(saved.status, JSON.stringify(saved.body)).toBe(200)
  state.med = saved.body.data
  const supplier = await call(request, state.token, 'POST', '/clinic/suppliers', { name: SUPPLIER, status: 'active' })
  state.supplier = supplier.body.data
  const purchase = await call(request, state.token, 'POST', '/clinic/purchases', {
    supplier_uuid: state.supplier.uuid, purchased_on: new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Karachi' }),
    items: [{ product_uuid: state.med.uuid, unit_uuid: state.med.units.find((u) => u.name === 'Box').uuid, packages: 5, price_per_package: 300, batch_number: `L-${RUN}`, expires_on: new Date(Date.now() + 400 * 864e5).toISOString().slice(0, 10) }],
  })
  expect(purchase.status, JSON.stringify(purchase.body)).toBe(201)
})

test('a strip is sold from Billing through the pack chooser', async ({ page, request }) => {
  const watch = watchPage(page)
  await adminAs(page, USERS.clinicAdmin)
  await page.goto(`${URLS.admin}/clinic/billing`, { waitUntil: 'networkidle' })
  await page.locator('main').getByRole('button', { name: 'Pharmacy', exact: true }).click()
  await page.getByLabel('Search the price list').fill('Loratadine')
  await page.getByRole('button', { name: new RegExp(NAME) }).first().click()
  const chooser = page.getByRole('dialog')
  await expect(chooser).toContainText('500 tablets in stock')
  await chooser.getByRole('button', { name: /Strip of 10/ }).click()
  await chooser.getByRole('button', { name: 'Done' }).click()
  await expect(page.locator('main')).toContainText(`${NAME} — Strip of 10`)
  // A new pharmacy item needs a prescription by default: the bill asks for it to be seen.
  await page.getByText('I have seen the prescription').click()
  await page.getByRole('button', { name: /^Charge/ }).click()
  await expect(page.getByText(/^Invoice SC-/)).toBeVisible({ timeout: 30000 })
  const med = await call(request, state.token, 'GET', `/clinic/products/${state.med.uuid}`)
  expect(med.body.data.stock_quantity).toBe(490)
  expect(watch.problems()).toEqual([])
})

test('a supplier is paid on account from Suppliers', async ({ page, request }) => {
  await adminAs(page, USERS.clinicAdmin)
  await page.goto(`${URLS.admin}/clinic/suppliers`, { waitUntil: 'networkidle' })
  const row = page.locator('main tr', { hasText: SUPPLIER })
  await expect(row).toContainText('1,500')
  await row.getByRole('button', { name: 'Pay' }).click()
  await page.getByLabel('Amount (PKR) *').fill('600')
  await page.getByRole('button', { name: 'Record payment' }).click()
  await expect(row).toContainText('900', { timeout: 15000 })
  const supplier = await call(request, state.token, 'GET', `/clinic/suppliers/${state.supplier.uuid}`)
  expect(Number(supplier.body.data.balance)).toBe(900)
})
