// The pharmacy by its packs, end to end: a medicine counted in tablets and sold by the tablet, strip or
// box; bought by the box from a supplier into a batch; on the till, found by its generic name, the pack
// chosen, charged; afterwards the stock is down by the tablets given (2 strips + 3 tablets = 23).
import { expect, test } from '@playwright/test'
import { URLS, USERS } from '../support/config.mjs'
import { apiLogin, layoutFaults, watchPage } from '../support/helpers.js'

test.describe.configure({ mode: 'serial' })

const call = async (request, token, method, path, data) => {
  const r = await request.fetch(`${URLS.api}${path}`, { method, data, headers: { Accept: 'application/json', Authorization: `Bearer ${token}` } })
  return { status: r.status(), body: await r.json().catch(() => null) }
}
const RUN = Date.now() % 100000
const NAME = `E2E Paracip ${RUN}`
const state = {}

test('setup: a supplier, a medicine in tablets, strips and boxes, and 10 boxes bought', async ({ request }) => {
  state.admin = await apiLogin(request, USERS.clinicAdmin)
  const supplier = await call(request, state.admin, 'POST', '/clinic/suppliers', { name: `E2E Supplier ${RUN}`, status: 'active' })
  expect(supplier.status, JSON.stringify(supplier.body)).toBe(201)
  const med = await call(request, state.admin, 'POST', '/clinic/products', {
    type: 'pharmacy', name: NAME, generic_name: `Paracetamol E2E${RUN}`, strength: '500mg', dosage_form: 'tablet', base_unit: 'tablet', price: 6, low_stock_threshold: 20, status: 'active',
    units: [{ name: 'Strip', base_quantity: 10, price: 60 }, { name: 'Box', base_quantity: 100, price: 500, is_purchase_unit: true }],
  })
  expect(med.status, JSON.stringify(med.body)).toBe(201)
  state.med = med.body.data
  const box = state.med.units.find((u) => u.name === 'Box').uuid
  const expires = new Date(Date.now() + 365 * 864e5).toISOString().slice(0, 10)
  const purchase = await call(request, state.admin, 'POST', '/clinic/purchases', {
    supplier_uuid: supplier.body.data.uuid, purchased_on: new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Karachi' }),
    items: [{ product_uuid: state.med.uuid, unit_uuid: box, packages: 10, price_per_package: 400, batch_number: `E2E-${RUN}`, expires_on: expires }],
  })
  expect(purchase.status, JSON.stringify(purchase.body)).toBe(201)
  expect(purchase.body.data.items[0].base_quantity).toBe(1000)
})

test('on the till: found by its generic name, 2 strips and 3 tablets chosen, charged', async ({ page }) => {
  const watch = watchPage(page)
  const token = await apiLogin(page.request, USERS.counter, { pos: true })
  await page.goto(URLS.pos)
  await page.evaluate((t) => localStorage.setItem('pos_dev_session', JSON.stringify({ token: t })), token)
  await page.reload()
  await page.getByRole('tab', { name: 'Skin Clinic' }).click()
  await page.getByRole('tab', { name: /Pharmacy/ }).click({ timeout: 30000 })
  await page.getByPlaceholder(/Search medicines/).fill(`Paracetamol E2E${RUN}`)
  await page.locator('main button').filter({ hasText: NAME }).first().click()

  // The pack picker: a tablet, a strip of 10, a box of 100, each at its price.
  const picker = page.getByRole('dialog')
  await expect(picker).toContainText('Strip of 10')
  await expect(picker).toContainText('Box of 100')
  await expect(picker).toContainText('1000 tablets left to give')
  expect(await layoutFaults(page)).toEqual([])
  await picker.getByRole('button', { name: 'Add Strip of 10' }).click()
  await picker.getByRole('button', { name: 'Add Strip of 10' }).click()
  for (let i = 0; i < 3; i++) await picker.getByRole('button', { name: 'Add 1 tablet' }).click()
  await expect(picker).toContainText('977 tablets left to give')
  await picker.getByRole('button', { name: 'Done' }).click()

  const aside = page.locator('aside').last()
  await expect(aside).toContainText(`${NAME} — Strip of 10`)
  // 2 × 60 + 3 × 6 = 138.
  await expect(aside).toContainText(/Total\s*Rs\s138/)
  await aside.getByRole('button', { name: /^Charge/ }).click()
  await expect(page.getByText(/Bill saved/i).first()).toBeVisible({ timeout: 30000 })
  expect(watch.problems()).toEqual([])
})

test('the stock is down by 23 tablets, from the batch', async ({ request }) => {
  const med = await call(request, state.admin, 'GET', `/clinic/products/${state.med.uuid}`)
  expect(med.body.data.stock_quantity).toBe(977)
  expect(med.body.data.batches[0].quantity).toBe(977)
})
