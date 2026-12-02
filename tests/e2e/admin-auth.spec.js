// Signing in and out of the admin panel, and who may open what. Every
// screen-level refusal is checked again on the API, which is what really
// protects the data.
import { expect, test } from '@playwright/test'
import { PASSWORD, URLS, USERS } from '../support/config.mjs'
import { adminAs, apiLogin, watchPage } from '../support/helpers.js'

const A = URLS.admin
const api = (request, token, method, path, data) =>
  request.fetch(`${URLS.api}${path}`, { method, data, headers: { Accept: 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) } })

test.describe('signing in', () => {
  test('empty fields, a bad email and a wrong password are refused with a message', async ({ page }) => {
    const watch = watchPage(page, { ignore: [/\/auth\/login/] })
    await page.goto(`${A}/login`)
    await page.getByRole('button', { name: /sign in|log in/i }).click()
    await expect(page.getByText('Email is required')).toBeVisible()
    await expect(page.getByText('Password is required')).toBeVisible()

    await page.getByLabel('Email').fill('not-an-email')
    await page.getByLabel('Password').fill('x')
    await page.getByRole('button', { name: /sign in|log in/i }).click()
    await expect(page.getByText('Enter a valid email address')).toBeVisible()

    await page.getByLabel('Email').fill(USERS.owner)
    await page.getByLabel('Password').fill('wrong-password')
    await page.getByRole('button', { name: /sign in|log in/i }).click()
    await expect(page.getByText(/credentials|incorrect|invalid/i).first()).toBeVisible()
    await expect(page).toHaveURL(/\/login$/)
    expect(watch.problems()).toEqual([])
  })

  test('the owner signs in, survives a refresh, and signs out for good', async ({ page }) => {
    const watch = watchPage(page)
    await page.goto(`${A}/login`)
    await page.getByLabel('Email').fill(USERS.owner)
    await page.getByLabel('Password').fill(PASSWORD)
    await page.getByRole('button', { name: /sign in|log in/i }).click()
    await expect(page).not.toHaveURL(/\/login/)
    await expect(page.locator('aside')).toBeVisible()
    await page.reload()
    await expect(page.locator('aside')).toBeVisible()

    const token = await page.evaluate(() => localStorage.getItem('admin_access_token'))
    await page.getByRole('button', { name: /^Account menu/ }).click()
    await page.getByRole('button', { name: 'Log out' }).or(page.getByRole('menuitem', { name: 'Log out' })).first().click()
    await expect(page).toHaveURL(/\/login/)
    // The old session is dead on the server, not only forgotten by the browser.
    expect((await api(page.request, token, 'GET', '/auth/me')).status()).toBe(401)
    // The back button does not bring the panel back (sign-in and sign-out replace the history entry).
    await page.goBack()
    expect(page.url()).not.toMatch(/\/admin-panel\/(?!login)/)
    await expect(page.locator('aside')).toHaveCount(0)
    expect(watch.problems()).toEqual([])
  })

  test('a page opened without signing in goes to the sign-in page', async ({ page }) => {
    for (const path of ['/', '/invoices', '/clinic', '/clinic/patients', '/clinic/settings', '/branches']) {
      await page.goto(A + path)
      await expect(page, path).toHaveURL(/\/login/)
    }
  })

  test('an expired or forged session is sent back to sign in', async ({ page }) => {
    await page.goto(`${A}/login`)
    await page.evaluate(() => localStorage.setItem('admin_access_token', '999|forged-token-value'))
    await page.goto(`${A}/`)
    await expect(page).toHaveURL(/\/login/, { timeout: 15000 })
    expect(await page.evaluate(() => localStorage.getItem('admin_access_token'))).toBeNull()
  })

  test('a till login is turned away from the admin panel', async ({ page, request }) => {
    await page.goto(`${A}/login`)
    await page.getByLabel('Email').fill(USERS.till)
    await page.getByLabel('Password').fill(PASSWORD)
    await page.getByRole('button', { name: /sign in|log in/i }).click()
    await expect(page.getByText(/POS login|POS desktop app/i).first()).toBeVisible()
    await expect(page).toHaveURL(/\/login/)
    const r = await request.post(`${URLS.api}/auth/login`, { data: { email: USERS.till, password: PASSWORD, client: 'admin' }, headers: { Accept: 'application/json' } })
    expect(r.status()).toBeGreaterThanOrEqual(400)
  })
})

test.describe('who may open what', () => {
  test('a clinic receptionist does not see or reach admin-only areas', async ({ page, request }) => {
    await adminAs(page, USERS.receptionist)
    await page.goto(`${A}/clinic`)
    const menu = (await page.locator('aside a').allTextContents()).join(' | ')
    for (const hidden of ['Website Gallery', 'Users', 'Settings', 'Audit']) expect(menu, `${hidden} is not in the receptionist's menu`).not.toContain(hidden)
    for (const path of ['/clinic/website-gallery', '/clinic/users', '/clinic/settings', '/clinic/audit']) {
      await page.goto(A + path)
      await expect(page.locator('main'), path).toContainText(/Not available|does not include this page/i)
    }
    // And the API refuses even when the screen is bypassed.
    const token = await apiLogin(request, USERS.receptionist)
    for (const path of ['/clinic/gallery', '/clinic/users', '/clinic/settings', '/clinic/audit']) expect((await api(request, token, 'GET', path)).status(), path).toBe(403)
    // The studio's data is closed to every clinic account.
    for (const path of ['/invoices', '/customers', '/branches', '/products']) expect((await api(request, token, 'GET', path)).status(), path).toBe(403)
  })

  test('a branch admin sees only their own branch', async ({ request }) => {
    const mine = await apiLogin(request, USERS.branchAdmin)
    const branches = await (await api(request, await apiLogin(request, USERS.owner), 'GET', '/branches')).json()
    const other = branches.data.find((b) => !/main/i.test(b.code ?? b.name))
    expect(other).toBeTruthy()
    // Branch management belongs to the owner.
    expect((await api(request, mine, 'GET', '/branches')).status()).toBe(403)
    expect((await api(request, mine, 'POST', '/branches', { name: 'Sneaky', code: 'SNK' })).status()).toBe(403)
    // Another branch's records cannot be fetched by naming that branch.
    const invoices = await api(request, mine, 'GET', `/invoices?branch=${other.uuid}&per_page=100`)
    expect(invoices.status()).toBe(200)
    const body = await invoices.json()
    for (const inv of body.data) expect(inv.branch?.uuid ?? inv.branch_uuid ?? null, 'only own-branch invoices').not.toBe(other.uuid)
    // The clinic is closed to a studio branch admin.
    expect((await api(request, mine, 'GET', '/clinic/patients')).status()).toBe(403)
  })
})
