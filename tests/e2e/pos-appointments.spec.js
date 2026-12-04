// A booking made on either website reaches the till at once, whatever day it
// is for (QA 2026-12-04: a website request for tomorrow did not show on the
// till's Appointments, which opens on today): the sidebar counts the requests
// waiting, and Appointments lists those on other days above the day, where
// they can be confirmed.
import { expect, test } from '@playwright/test'
import { PASSWORD, URLS, USERS } from '../support/config.mjs'
import { watchPage } from '../support/helpers.js'

test.describe.configure({ mode: 'serial' })

const stamp = Date.now() % 100000
const STUDIO_CLIENT = `Web Studio ${stamp}`
const CLINIC_PATIENT = `Web Clinic ${stamp}`
const tomorrow = (() => {
  const d = new Date(Date.now() + 86400000)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
})()

test('setup: a request for tomorrow on each website, as a visitor books it', async ({ request }) => {
  const branch = (await (await request.get(`${URLS.api}/public/branches`)).json()).data[0]
  const service = (await (await request.get(`${URLS.api}/public/services?branch=${branch.uuid}`)).json()).data[0]
  const studio = await request.post(`${URLS.api}/public/appointments`, {
    headers: { Accept: 'application/json' },
    data: { branch_uuid: branch.uuid, name: STUDIO_CLIENT, phone: '0300 4440001', scheduled_at: `${tomorrow} 17:00`, service_uuids: [service.uuid] },
  })
  expect(studio.status(), await studio.text()).toBe(201)
  const clinic = await request.post(`${URLS.api}/public/clinic/appointments`, {
    headers: { Accept: 'application/json' },
    data: { name: CLINIC_PATIENT, phone: '0300 4440002', scheduled_at: `${tomorrow} 12:30`, consent: true },
  })
  expect(clinic.status(), await clinic.text()).toBe(201)
})

for (const [tab, person, time] of [
  ['Skin Clinic', CLINIC_PATIENT, '12:30 pm'],
  ['Studio', STUDIO_CLIENT, '5:00 pm'],
]) {
  test(`${tab}: the till shows tomorrow's website request on today's screen, and confirms it`, async ({ page }) => {
    const watch = watchPage(page)
    await page.goto(URLS.pos)
    await page.getByLabel('Email').fill(USERS.counter)
    await page.getByLabel('Password', { exact: true }).fill(PASSWORD)
    await page.getByRole('button', { name: /sign in/i }).click()
    await page.getByRole('tab', { name: tab }).click()
    if (tab === 'Studio') {
      const open = page.getByRole('button', { name: 'Open the counter' })
      if (await open.waitFor({ timeout: 8000 }).then(() => true, () => false)) {
        await page.getByLabel(/Opening cash/i).fill('5000')
        await open.click()
        // Day Open returns to the sale screen; wait for it before going on.
        await expect(page.getByPlaceholder(/Search the whole menu/)).toBeVisible({ timeout: 30000 })
      }
    }

    // The sidebar counts what is waiting, on any screen.
    const nav = page.locator('nav button', { hasText: 'Appointments' }).first()
    await expect(nav).toHaveText(/Appointments\s*\d+/, { timeout: 70000 })
    await nav.click()

    // Today is on screen; tomorrow's request is listed above it, at its own time.
    const waiting = page.locator('section[aria-label="Requests waiting on other days"]')
    const row = waiting.locator('li', { hasText: person })
    await expect(row).toBeVisible({ timeout: 30000 })
    await expect(row).toContainText('Tomorrow')
    await expect(row).toContainText(time)

    // Confirmed from here, it leaves the list; on its day it is confirmed.
    await row.getByRole('button', { name: 'Confirm' }).click()
    await expect(waiting.locator('li', { hasText: person })).toHaveCount(0, { timeout: 20000 })
    await page.getByRole('button', { name: 'Next day' }).click()
    const card = page.locator('main div.rounded-2xl', { hasText: person }).first()
    await expect(card).toBeVisible({ timeout: 20000 })
    await expect(card).toContainText('Confirmed')
    expect(watch.problems()).toEqual([])
  })
}
