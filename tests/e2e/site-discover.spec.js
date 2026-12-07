import { expect, test } from '@playwright/test'
import { URLS } from '../support/config.mjs'

test('combined homepage filters both businesses, searches and routes bookings', async ({
  page,
}) => {
  await page.goto(URLS.site)
  await expect(
    page.getByRole('link', { name: 'Jasmine Aesthetic Studio', exact: true }),
  ).toHaveAttribute('href', '/aestheticstudio')
  await expect(
    page.getByRole('link', { name: 'Jasmine Skin Clinic', exact: true }),
  ).toHaveAttribute('href', '/skinclinic')
  await page.getByRole('link', { name: 'Or explore all of Jasmine' }).click()
  const catalog = page.locator('#discover-services')
  await expect(catalog.locator('article').first()).toBeVisible()
  await expect(catalog.locator('article a[href^="/aestheticstudio/book"]')).not.toHaveCount(0)
  await expect(catalog.locator('article a[href^="/skinclinic/book"]')).not.toHaveCount(0)
  const filters = page.getByRole('group', { name: 'Filter services by business' })
  await filters.getByRole('button', { name: 'Clinic', exact: true }).click()
  await expect(catalog.locator('article a[href^="/aestheticstudio"]')).toHaveCount(0)
  await expect(catalog.locator('article').first()).toContainText('Skin Clinic')
  await page
    .getByRole('searchbox', { name: 'Search services and treatments' })
    .fill('no-match-987654')
  await expect(catalog.getByText('No matches yet.', { exact: false })).toBeVisible()
  await catalog.getByRole('button', { name: 'Clear filters' }).click()
  await expect(catalog.locator('article').first()).toBeVisible()
  await filters.getByRole('button', { name: 'Studio', exact: true }).click()
  const firstBooking = catalog.locator('article a').first()
  await expect(firstBooking).toHaveAttribute('href', /\/aestheticstudio\/book\?service=/)
  await firstBooking.click()
  await expect(page).toHaveURL(/\/aestheticstudio\/book\?service=/)
})

test('Shorts hover plays one muted inline video and stops on leave or Escape', async ({ page }) => {
  await page.route('https://www.youtube-nocookie.com/**', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<p>YouTube player</p>' }),
  )
  await page.goto(URLS.site)
  const section = page.locator('#youtube-shorts')
  const cards = section.locator('li')
  await expect(cards).toHaveCount(12)
  await expect(section.locator('iframe')).toHaveCount(0)
  await cards.first().scrollIntoViewIfNeeded()
  const before = await cards.first().boundingBox()
  await cards.first().hover()
  await expect(cards.first().locator('iframe')).toBeVisible()
  await expect(section.locator('iframe')).toHaveAttribute('src', /autoplay=1&mute=1&playsinline=1/)
  await expect(page.getByRole('dialog')).toHaveCount(0)
  expect((await cards.first().boundingBox()).height).toBe(before.height)
  await cards.nth(1).hover()
  await expect(cards.nth(1).locator('iframe')).toBeVisible()
  await expect(section.locator('iframe')).toHaveCount(1)
  await section.getByRole('heading').hover()
  await expect(section.locator('iframe')).toHaveCount(0)
  const keyboardPlay = cards
    .first()
    .getByRole('button', { name: /^Play / })
    .last()
  await keyboardPlay.focus()
  await page.keyboard.press('Enter')
  await expect(cards.first().locator('iframe')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(section.locator('iframe')).toHaveCount(0)
  await expect(keyboardPlay).toBeFocused()
  expect(page.context().pages()).toHaveLength(1)
  await page.goto(`${URLS.site}/skinclinic`)
  await page.locator('#youtube-shorts li').first().hover()
  await expect(page.locator('#youtube-shorts li').first().locator('iframe')).toBeVisible()
})

test('Shorts tap plays inline on touch screens and stops when scrolled away', async ({
  browser,
}) => {
  const context = await browser.newContext({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 844 },
  })
  const page = await context.newPage()
  try {
    await page.route('https://www.youtube-nocookie.com/**', (route) =>
      route.fulfill({ contentType: 'text/html', body: '<p>YouTube player</p>' }),
    )
    await page.goto(URLS.site)
    const section = page.locator('#youtube-shorts')
    await expect(section.locator('li')).toHaveCount(12)
    await section.scrollIntoViewIfNeeded()
    await expect(section.locator('iframe')).toHaveCount(0)
    await section
      .locator('li')
      .first()
      .getByRole('button', { name: /^Play / })
      .first()
      .tap()
    await expect(section.locator('li').first().locator('iframe')).toBeVisible()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await section.getByRole('button', { name: /^Stop / }).tap()
    await expect(section.locator('iframe')).toHaveCount(0)
    await section
      .locator('li')
      .first()
      .getByRole('button', { name: /^Play / })
      .first()
      .tap()
    await expect(section.locator('iframe')).toHaveCount(1)
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }))
    await expect(section.locator('iframe')).toHaveCount(0)
    expect(context.pages()).toHaveLength(1)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  } finally {
    await context.close()
  }
})

test('one unavailable business does not prevent exploring the other', async ({ page }) => {
  await page.route('**/api/v1/public/clinic', (route) =>
    route.fulfill({ status: 503, contentType: 'application/json', body: '{}' }),
  )
  await page.goto(URLS.site)
  const catalog = page.locator('#discover-services')
  await expect(catalog.locator('article').first()).toBeVisible()
  await expect(catalog.getByRole('status')).toContainText('Some services could not be loaded')
  await expect(catalog.locator('article a[href^="/aestheticstudio"]')).not.toHaveCount(0)
})

test('hidden studio prices stay hidden on the combined page', async ({ page }) => {
  await page.route('**/api/v1/public/settings', async (route) => {
    const response = await route.fetch()
    const body = await response.json()
    body.data.show_service_prices = false
    await route.fulfill({ response, json: body })
  })
  await page.goto(URLS.site)
  const catalog = page.locator('#discover-services')
  await expect(catalog.locator('article').first()).toBeVisible()
  await page
    .getByRole('group', { name: 'Filter services by business' })
    .getByRole('button', { name: 'Studio', exact: true })
    .click()
  await expect(catalog.locator('article').first()).toBeVisible()
  await expect(catalog).not.toContainText(/Rs\.?\s*[\d,]+|PKR\s*[\d,]+/)
})
