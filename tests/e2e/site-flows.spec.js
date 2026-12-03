// What a visitor does on the two websites: moving around (menus, links,
// back/forward, refresh), contacting the business, and booking.
import { expect, test } from '@playwright/test'
import { URLS } from '../support/config.mjs'
import { apiLogin, watchPage } from '../support/helpers.js'

const STUDIO = `${URLS.site}/aestheticstudio`
const CLINIC = `${URLS.site}/skinclinic`

/** Every same-site link on the page, as paths. */
const internalLinks = (page) =>
  page.evaluate((origin) => [...new Set([...document.querySelectorAll('a[href]')].map((a) => a.href).filter((h) => h.startsWith(origin)).map((h) => h.slice(origin.length).split(/[?#]/)[0]))], URLS.site)

test.describe('gateway', () => {
  test('the two cards lead to the two businesses', async ({ page }) => {
    await page.goto(URLS.site)
    await page.getByRole('link', { name: /Aesthetic Studio/i }).first().click()
    await expect(page).toHaveURL(/\/aestheticstudio\/?$/)
    await page.goBack()
    await page.getByRole('link', { name: /Skin Clinic/i }).first().click()
    await expect(page).toHaveURL(/\/skinclinic\/?$/)
  })
})

test.describe('skin clinic website', () => {
  test('every menu item opens its page, and back, forward and refresh keep the page', async ({ page }) => {
    const watch = watchPage(page)
    await page.goto(CLINIC)
    const nav = page.locator('header nav').first()
    for (const label of ['Treatments', 'Packages', 'Doctors', 'Gallery', 'About', 'Contact', 'Home']) {
      await nav.getByRole('link', { name: label, exact: true }).click()
      await expect(page.locator('h1').first()).toBeVisible()
      if (label !== 'Home') await expect(page).toHaveURL(new RegExp(`/skinclinic/${label.toLowerCase()}$`))
    }
    await page.goBack()
    await expect(page).toHaveURL(/\/skinclinic\/contact$/)
    await page.goBack()
    await expect(page).toHaveURL(/\/skinclinic\/about$/)
    await page.goForward()
    await expect(page).toHaveURL(/\/skinclinic\/contact$/)
    await page.reload()
    await expect(page.locator('h1').first()).toContainText(/Contact|Visit/i)
    expect(watch.problems()).toEqual([])
  })

  test('the phone menu opens, navigates and closes', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto(CLINIC)
    await page.getByRole('button', { name: 'Open menu' }).click()
    await page.locator('header').getByRole('link', { name: 'Doctors', exact: true }).click()
    await expect(page).toHaveURL(/\/skinclinic\/doctors$/)
    await expect(page.getByRole('button', { name: 'Open menu' })).toBeVisible()
    // Left open, the menu still closes when the page changes another way (the back button).
    await page.getByRole('button', { name: 'Open menu' }).click()
    await page.goBack()
    await expect(page).toHaveURL(/\/skinclinic\/?$/)
    await expect(page.getByRole('button', { name: 'Open menu' })).toBeVisible()
  })

  test('no link on any page leads to a missing page', async ({ page }) => {
    test.setTimeout(300_000)
    const seen = new Set()
    const queue = ['/skinclinic']
    while (queue.length) {
      const path = queue.shift()
      if (seen.has(path) || !path.startsWith('/skinclinic')) continue
      seen.add(path)
      await page.goto(URLS.site + path, { waitUntil: 'networkidle' })
      await expect(page.locator('body'), `${path} is a real page`).not.toContainText(/page not found|doesn.t exist/i)
      for (const link of await internalLinks(page)) if (!seen.has(link)) queue.push(link)
    }
    expect(seen.size).toBeGreaterThan(7)
  })

  test('call, WhatsApp, email and social links are well formed and open safely', async ({ page }) => {
    for (const path of ['/skinclinic', '/skinclinic/contact']) {
      await page.goto(URLS.site + path, { waitUntil: 'networkidle' })
      const links = await page.locator('a[href^="tel:"], a[href^="mailto:"], a[href*="wa.me"], a[target=_blank]').evaluateAll((as) => as.map((a) => ({ href: a.href, target: a.target, rel: a.rel })))
      expect(links.length).toBeGreaterThan(0)
      for (const { href, target, rel } of links) {
        if (href.startsWith('tel:')) expect(href).toMatch(/^tel:\+?\d{10,13}$/)
        else if (href.startsWith('mailto:')) expect(href).toMatch(/^mailto:[^@\s]+@[^@\s]+\.[a-z]{2,}$/i)
        else if (href.includes('wa.me')) expect(href).toMatch(/^https:\/\/wa\.me\/\d{11,13}(\?text=.*)?$/)
        if (target === '_blank') expect(rel, `${href} opens a new tab without access back`).toMatch(/noopener|noreferrer/)
      }
    }
  })

  test('the booking form checks what is missing, then books', async ({ page, request }) => {
    const watch = watchPage(page)
    await page.goto(`${CLINIC}/book`, { waitUntil: 'networkidle' })
    const send = page.getByRole('button', { name: 'Request appointment' })
    await send.click()
    for (const message of ['Please enter your name.', 'Please enter your phone number.', 'Please choose a date.', 'Please choose a time.', 'Please tick this so we may call you.']) await expect(page.getByText(message)).toBeVisible()

    // A phone number the server does not accept.
    await page.getByLabel('Your name *').fill('E2E Visitor')
    await page.getByLabel('Phone *').fill('12')
    const day = new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10)
    await page.getByLabel('Date *').fill(day)
    await page.getByLabel('Time *').fill('14:00')
    await page.getByRole('checkbox').check()
    await send.click()
    await expect(page.locator('form')).toContainText(/phone/i)

    await page.getByLabel('Phone *').fill('0300 1234567')
    await send.click()
    await expect(page.getByRole('heading', { name: 'Request received' })).toBeVisible()

    // It reached the clinic: the receptionist sees it.
    const token = await apiLogin(request, 'clinic.reception@example.test')
    const list = await request.get(`${URLS.api}/clinic/appointments?per_page=50`, { headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' } })
    expect(list.status()).toBe(200)
    expect(JSON.stringify(await list.json())).toContain('E2E Visitor')
    expect(watch.problems()).toEqual([])
  })
})

test('both heroes keep their buttons and slide controls on small phones', async ({ page }) => {
  // The hero hides what overflows, so a control pushed off the screen does not scroll the page: it is just gone.
  for (const path of ['/skinclinic', '/aestheticstudio']) {
    for (const width of [360, 375, 390]) {
      await page.setViewportSize({ width, height: 800 })
      await page.goto(URLS.site + path, { waitUntil: 'networkidle' })
      const outside = await page.locator('section').first().evaluate((hero) => {
        const W = document.documentElement.clientWidth
        return [...hero.querySelectorAll('a, button')].filter((e) => e.getBoundingClientRect().right > W + 1).map((e) => (e.textContent || e.getAttribute('aria-label')).trim())
      })
      expect(outside, `${path} at ${width}px`).toEqual([])
    }
  }
  // Three slides on the clinic, each with its own picture (reduced motion: no cross-fade, one picture at a time).
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto(`${URLS.site}/skinclinic`, { waitUntil: 'networkidle' })
  const pictures = new Set()
  await expect(page.getByRole('button', { name: /^Go to slide/ })).toHaveCount(3)
  for (let i = 1; i <= 3; i++) {
    await page.getByRole('button', { name: `Go to slide ${i}` }).click()
    await page.waitForTimeout(900)
    pictures.add(await page.locator('section img[loading=eager]').first().evaluate((img) => img.complete && img.naturalWidth > 0 && img.currentSrc))
  }
  expect([...pictures].filter(Boolean)).toHaveLength(3)
})

test.describe('skin clinic website on a slow connection', () => {
  // The clinic's details arrive 2.5 s late: the page holds their place (no
  // jump, CLS under 0.1) and never says "coming soon" for something that exists.
  for (const path of ['/skinclinic/treatments', '/skinclinic/doctors', '/skinclinic/packages']) {
    test(`${path} holds its place while loading`, async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 })
      await page.route('**/api/v1/public/clinic', async (route) => {
        await new Promise((r) => setTimeout(r, 2500))
        await route.continue()
      })
      await page.addInitScript(() => {
        window.__cls = 0
        new PerformanceObserver((l) => l.getEntries().forEach((e) => !e.hadRecentInput && (window.__cls += e.value))).observe({ type: 'layout-shift', buffered: true })
      })
      const answered = page.waitForResponse('**/api/v1/public/clinic', { timeout: 30000 })
      await page.goto(URLS.site + path)
      await page.waitForTimeout(1200)
      await expect(page.locator('main, body').first()).not.toContainText(/introduced here soon|Ask us about treatment packages/)
      await answered
      await page.waitForLoadState('networkidle')
      await page.waitForTimeout(1500)
      expect(await page.evaluate(() => window.__cls), 'layout shift').toBeLessThan(0.1)
    })
  }
})

test.describe('aesthetic studio website', () => {
  test('menu links reach their pages and home sections', async ({ page }) => {
    const watch = watchPage(page)
    await page.goto(`${STUDIO}/about`, { waitUntil: 'networkidle' })
    for (const [label, id] of [['Staff', 'team'], ['Gallery', 'gallery'], ['Pricing', 'pricing'], ['Contact', 'contact']]) {
      await page.goto(`${STUDIO}/about`, { waitUntil: 'networkidle' })
      await page.locator('header').getByRole('link', { name: label, exact: true }).first().click()
      await expect(page).toHaveURL(new RegExp(`/aestheticstudio/?#${id}$`))
      await expect(page.locator(`#${id}`), `the home page has a #${id} section`).toBeInViewport({ ratio: 0.05, timeout: 15000 })
    }
    await page.locator('header').getByRole('link', { name: 'About', exact: true }).first().click()
    await expect(page).toHaveURL(/\/aestheticstudio\/about$/)
    await page.goBack()
    await page.reload()
    await expect(page).toHaveURL(/\/aestheticstudio\/?#contact$/)
    expect(watch.problems()).toEqual([])
  })

  test('no link on any page leads to a missing page', async ({ page }) => {
    test.setTimeout(300_000)
    const seen = new Set()
    const queue = ['/aestheticstudio']
    while (queue.length) {
      const path = queue.shift()
      if (seen.has(path) || !path.startsWith('/aestheticstudio') || seen.size > 40) continue
      seen.add(path)
      await page.goto(URLS.site + path, { waitUntil: 'networkidle' })
      await expect(page.locator('body'), `${path} is a real page`).not.toContainText(/page not found|doesn.t exist/i)
      for (const link of await internalLinks(page)) if (!seen.has(link)) queue.push(link)
    }
    expect(seen.size).toBeGreaterThan(6)
  })

  test('call, WhatsApp, email and social links are well formed and open safely', async ({ page }) => {
    await page.goto(STUDIO, { waitUntil: 'networkidle' })
    const links = await page.locator('a[href^="tel:"], a[href^="mailto:"], a[href*="wa.me"], a[target=_blank]').evaluateAll((as) => as.map((a) => ({ href: a.href, target: a.target, rel: a.rel })))
    expect(links.length).toBeGreaterThan(0)
    for (const { href, target, rel } of links) {
      if (href.startsWith('tel:')) expect(href).toMatch(/^tel:\+?\d{10,13}$/)
      else if (href.startsWith('mailto:')) expect(href).toMatch(/^mailto:[^@\s]+@[^@\s]+\.[a-z]{2,}$/i)
      else if (href.includes('wa.me')) expect(href).toMatch(/^https:\/\/wa\.me\/\d{11,13}(\?text=.*)?$/)
      if (target === '_blank') expect(rel, `${href} opens a new tab without access back`).toMatch(/noopener|noreferrer/)
    }
  })

  test('the booking form checks what is missing, then books', async ({ page, request }) => {
    const watch = watchPage(page)
    await page.goto(`${STUDIO}/book`, { waitUntil: 'networkidle' })
    const submit = page.getByRole('button', { name: /Submit Request/i })
    await submit.click()
    await expect(page.getByText('Please enter your name')).toBeVisible()
    await expect(page.getByText('Please enter your mobile number')).toBeVisible()

    await page.getByText('Main Branch').first().click()
    // The next open day at least two days ahead.
    const day = new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10)
    await page.getByLabel('Preferred Date').fill(day)
    const slot = page.getByLabel('Time Slot')
    await expect(slot).toBeEnabled()
    const first = await slot.locator('option:not([disabled])').first().getAttribute('value')
    await slot.selectOption(first)
    await page.getByLabel('Your Name').fill('E2E Studio Visitor')
    await page.getByLabel('Mobile Number').fill('0300 7654321')
    // Without a service the request is refused before it is sent.
    await submit.click()
    await expect(page.getByText('Please select at least one service.')).toBeVisible()
    await page.locator('form').getByRole('checkbox').first().check({ force: true }).catch(async () => {
      await page.locator('form button[aria-pressed], form label:has(input[type=checkbox])').first().click()
    })
    await submit.click()
    await expect(page.getByText('Request sent!')).toBeVisible()

    const token = await apiLogin(request, 'e2e.owner@example.test')
    const list = await request.get(`${URLS.api}/appointments?per_page=50&search=E2E`, { headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' } })
    expect(list.status()).toBe(200)
    expect(JSON.stringify(await list.json())).toContain('E2E Studio Visitor')
    expect(watch.problems()).toEqual([])
  })
})
