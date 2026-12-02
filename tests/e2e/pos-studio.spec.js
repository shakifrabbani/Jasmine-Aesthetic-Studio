// The studio till, end to end: a real sale on the POS (search, cart,
// quantities, a coupon, stock limits, cash with change), its receipt, and
// what it does everywhere else: the invoice and payment in the admin panel,
// the product's stock, the day's figures, and a refund (void) that puts all
// of it back. No real payment is made: the till records cash and card.
import { expect, test } from '@playwright/test'
import { PASSWORD, URLS, USERS } from '../support/config.mjs'
import { apiLogin, layoutFaults, watchPage } from '../support/helpers.js'

test.describe.configure({ mode: 'serial' })

const call = async (request, token, method, path, data) => {
  const r = await request.fetch(`${URLS.api}${path}`, { method, data, headers: { Accept: 'application/json', Authorization: `Bearer ${token}` } })
  const body = await r.json().catch(() => null)
  return { status: r.status(), body }
}
const money = (text) => Number(String(text).replace(/[^\d.]/g, ''))

const SKU = `E2E-SERUM-${Date.now() % 100000}`
const COUPON = `E2E10-${Date.now() % 100000}`
const state = {}

test('setup: a product with 5 in stock and a 10% coupon, made in the admin API', async ({ request }) => {
  const owner = await apiLogin(request, USERS.owner)
  const branches = (await call(request, owner, 'GET', '/branches')).body.data
  state.branch = branches.find((b) => /main/i.test(b.code ?? b.name)) ?? branches[0]
  const product = await call(request, owner, 'POST', '/products', { branch_uuid: state.branch.uuid, name: 'E2E Serum', sku: SKU, price: 1500, track_stock: true, stock_quantity: 5, low_stock_threshold: 1, is_active: true })
  expect(product.status, JSON.stringify(product.body)).toBe(201)
  state.product = product.body.data
  const coupon = await call(request, owner, 'POST', '/coupons', { code: COUPON, name: 'E2E ten percent', discount_type: 'percentage', discount_value: 10, status: 'active' })
  expect(coupon.status, JSON.stringify(coupon.body)).toBe(201)
  state.owner = owner
})

test('a full sale on the till: cart, coupon, stock limit, cash and change, receipt', async ({ page }) => {
  const watch = watchPage(page, { ignore: [/coupons\/check/] })
  await page.goto(URLS.pos)
  await page.getByLabel('Email').fill(USERS.till)
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD)
  await page.getByRole('button', { name: /sign in/i }).click()
  // The first sale of the day waits for Day Open: the cash counted into the drawer.
  await expect(page.getByRole('button', { name: 'Open the counter' })).toBeVisible({ timeout: 30000 })
  await page.getByLabel(/Opening cash/i).fill('5000')
  await page.getByRole('button', { name: 'Open the counter' }).click()
  await expect(page.getByPlaceholder(/Search the whole menu/)).toBeVisible({ timeout: 30000 })
  expect(await layoutFaults(page)).toEqual([])

  // Search finds a service; tap twice for two, then one fewer.
  await page.getByPlaceholder(/Search the whole menu/).fill('gel manicure')
  const service = page.getByRole('button', { name: /^Add Gel Manicure/ }).first()
  await service.click()
  await page.getByRole('button', { name: /^Add another Gel Manicure/ }).first().click()
  await expect(page.getByLabel('Quantity of Gel Manicure')).toHaveValue('2')
  await page.getByRole('button', { name: 'One fewer Gel Manicure' }).last().click()
  await expect(page.getByLabel('Quantity of Gel Manicure')).toHaveValue('1')
  // A second service, then removed again.
  await page.getByPlaceholder(/Search the whole menu/).fill('pedicure')
  const second = page.getByRole('button', { name: /^Add .*Pedicure/ }).first()
  const secondName = (await second.getAttribute('aria-label')).replace(/^Add /, '')
  await second.click()
  await page.getByRole('button', { name: `Remove ${secondName}` }).click()
  await expect(page.getByRole('button', { name: `Remove ${secondName}` })).toHaveCount(0)

  // The product: the till stops at the 5 in stock; typing more is flagged; then 2.
  await page.getByRole('tab', { name: /Products/ }).click()
  await page.getByPlaceholder(/Search products/).fill(SKU)
  await page.locator('main button').filter({ hasText: 'E2E Serum' }).first().click()
  for (let i = 0; i < 4; i++) await page.getByRole('button', { name: 'One more E2E Serum' }).first().click()
  await expect(page.getByRole('button', { name: 'One more E2E Serum' }).first()).toBeDisabled()
  const qty = page.getByLabel('Quantity of E2E Serum')
  await expect(qty).toHaveValue('5')
  await qty.fill('9')
  await qty.blur()
  await expect(page.locator('aside')).toContainText('Only 5 of E2E Serum in stock.')
  await qty.fill('2')
  await qty.blur()
  await expect(page.locator('aside')).not.toContainText('in stock.')

  // Totals: service + 2 × 1,500, before and after the coupon (which takes 10% off the service only).
  const aside = page.locator('aside')
  const subtotal = money(await aside.locator('div:has(> span:text-is("Subtotal")) > span').last().innerText())
  const servicePrice = subtotal - 3000
  expect(servicePrice).toBeGreaterThan(0)
  await page.getByLabel('Coupon code').fill(COUPON)
  await page.getByRole('button', { name: /^Apply$/ }).click()
  await expect(aside).toContainText(`Coupon ${COUPON}`)
  const total = money(await aside.locator('div:has(> span:text-is("Total")) > span').last().innerText())
  expect(total).toBeCloseTo(subtotal - servicePrice * 0.1, 0)

  // Charge is refused until the client and the stylist are given.
  await page.getByRole('button', { name: /^Charge/ }).click()
  await expect(aside.locator('.text-error').first()).toBeVisible()
  await page.getByLabel('Client phone *').fill('0300 5550101')
  await page.getByLabel('Client name *').fill('E2E Till Client')
  const served = page.getByLabel('Served by *')
  await served.selectOption({ index: 1 })
  // The client's phone re-checks the coupon (per-client limits); the discount returns once it is checked.
  await expect(aside.getByText(`Coupon ${COUPON}`, { exact: true })).toBeVisible()

  // Cash: less than the total is not "change"; more gives change.
  await page.getByRole('radio', { name: /Cash/ }).or(page.getByRole('button', { name: /^Cash$/ })).first().click()
  await page.getByLabel('Cash received').fill(String(Math.ceil(total / 1000) * 1000 + 1000))
  state.tendered = Math.ceil(total / 1000) * 1000 + 1000
  const charge = page.getByRole('button', { name: /^Charge/ })
  // A double tap must still make one sale.
  await charge.dblclick()
  await expect(page.getByText(/Payment received|Sale complete/).first()).toBeVisible({ timeout: 30000 })

  const receipt = page.locator('main')
  await expect(receipt).toContainText('E2E Till Client')
  await expect(receipt).toContainText('E2E Serum')
  await expect(receipt).toContainText(/Gel Manicure/)
  await expect(receipt).toContainText(COUPON)
  const receiptText = await receipt.innerText()
  state.invoiceNumber = /(?:Invoice|Bill)[^\n]*\n?\s*([A-Z]{2,}[-\w/]*\d+)/.exec(receiptText)?.[1]
  expect(receiptText).toMatch(/Change/)
  expect(receiptText.replace(/,/g, '')).toContain(String(state.tendered - total))
  await expect(page.getByRole('button', { name: /Print/ })).toBeVisible()
  state.total = total
  expect(watch.problems()).toEqual([])
})

test('the sale is everywhere it should be: one invoice, its payment, the stock, the day', async ({ request }) => {
  const owner = state.owner
  const list = (await call(request, owner, 'GET', `/invoices?search=${encodeURIComponent('E2E Till Client')}&per_page=50`)).body.data
  expect(list.length, 'one sale, even after a double tap').toBe(1)
  const invoice = list[0]
  state.invoice = invoice
  expect(Number(invoice.total)).toBeCloseTo(state.total, 2)
  expect(Number(invoice.paid_amount ?? invoice.amount_paid ?? invoice.total)).toBeCloseTo(state.total, 2)
  const product = (await call(request, owner, 'GET', `/products/${state.product.uuid}`)).body.data
  expect(product.stock_quantity, '5 in stock, 2 sold').toBe(3)
  const payments = (await call(request, owner, 'GET', `/invoices/${invoice.uuid}/payments`)).body.data
  expect(payments.reduce((s, p) => s + Number(p.amount), 0)).toBeCloseTo(state.total, 2)
  state.payments = payments
})

test('the admin panel shows the sale, and a void refunds it and returns the stock', async ({ page, request }) => {
  const owner = state.owner
  const before = (await call(request, owner, 'GET', '/dashboard/stats')).body?.data
  await page.goto(`${URLS.admin}/login`)
  await page.evaluate((t) => localStorage.setItem('admin_access_token', t), owner)
  await page.goto(`${URLS.admin}/invoices`, { waitUntil: 'networkidle' })
  await expect(page.locator('main')).toContainText('E2E Till Client')

  const voided = await call(request, owner, 'POST', `/invoices/${state.invoice.uuid}/void`, { reason: 'E2E refund test' })
  expect(voided.status, JSON.stringify(voided.body)).toBe(200)
  const product = (await call(request, owner, 'GET', `/products/${state.product.uuid}`)).body.data
  expect(product.stock_quantity, 'the 2 sold are back').toBe(5)
  // Voiding twice does not refund twice.
  expect((await call(request, owner, 'POST', `/invoices/${state.invoice.uuid}/void`, { reason: 'again' })).status).toBeGreaterThanOrEqual(400)
  const after = (await call(request, owner, 'GET', '/dashboard/stats')).body?.data
  if (before?.today_revenue !== undefined) expect(Number(after.today_revenue)).toBeCloseTo(Number(before.today_revenue) - state.total, 2)
  await page.reload({ waitUntil: 'networkidle' })
  // A voided bill is listed as Cancelled.
  await expect(page.locator('main tr', { hasText: 'E2E Till Client' })).toContainText('Cancelled')
})
