// Uploads from the admin panel, through to the website: a certificate given
// as a PDF (turned into a picture in the browser by pdf.js), and the website
// gallery's photo and video (with the still taken from the video).
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { ROOT, URLS, USERS } from '../support/config.mjs'
import { adminAs, watchPage } from '../support/helpers.js'

test.describe.configure({ mode: 'serial' })

const FIXTURES = join(ROOT, 'tests', 'fixtures')
const drawerFile = (page) => page.locator('div.fixed.inset-0 input[type=file]')
const CAPTION = `E2E Sample Certificate ${Date.now() % 100000}`

test('a certificate uploaded as a PDF becomes a picture, and the website shows it', async ({ page }) => {
  const watch = watchPage(page)
  await adminAs(page, USERS.clinicAdmin)
  await page.goto(`${URLS.admin}/clinic/certificates`, { waitUntil: 'networkidle' })
  await page.getByRole('button', { name: /new certificate/i }).first().click()
  await drawerFile(page).setInputFiles(join(FIXTURES, 'sample-certificate.pdf'))
  // pdf.js draws page 1 into a JPEG in the browser.
  await expect(page.locator('div.fixed.inset-0')).toContainText('sample-certificate.jpg', { timeout: 30000 })
  await page.locator('div.fixed.inset-0 input').filter({ hasNot: page.locator('[type=file]') }).first().fill(CAPTION)
  await page.locator('div.fixed.inset-0').getByRole('button', { name: 'Save' }).click()
  await expect(drawerFile(page)).toHaveCount(0, { timeout: 30000 })
  await expect(page.locator('main')).toContainText(CAPTION)

  await page.goto(`${URLS.site}/skinclinic/doctors`, { waitUntil: 'networkidle' })
  const card = page.locator('button', { hasText: CAPTION })
  await card.scrollIntoViewIfNeeded()
  const size = await card.locator('img').evaluate(async (img) => {
    await img.decode().catch(() => {})
    return [img.naturalWidth, img.naturalHeight]
  })
  expect(size[0], 'the picture loads').toBeGreaterThan(400)
  expect(size[1] / size[0], 'an A4 page, upright').toBeGreaterThan(1.3)
  expect(watch.problems()).toEqual([])
})

test('a photo and a video in the website gallery: uploaded, ordered, and played on the website', async ({ page }) => {
  const watch = watchPage(page)
  await adminAs(page, USERS.clinicAdmin)
  await page.goto(`${URLS.admin}/clinic/website-gallery`, { waitUntil: 'networkidle' })
  for (const [file, caption] of [[join(ROOT, 'public', 'hero', 'jasmine-clinic-hero.webp'), 'E2E reception photo'], [join(FIXTURES, 'sample-clip.webm'), 'E2E clinic clip']]) {
    await page.getByRole('button', { name: 'Add photo or video' }).first().click()
    await drawerFile(page).setInputFiles(file)
    await expect(page.locator('div.fixed.inset-0')).not.toContainText('Reading the video', { timeout: 20000 })
    if (file.endsWith('.webm')) await expect(page.locator('div.fixed.inset-0')).toContainText('cover picture taken from the video')
    await page.getByPlaceholder('e.g. Our treatment room').fill(caption)
    await page.locator('div.fixed.inset-0').getByRole('button', { name: 'Save' }).click()
    await expect(drawerFile(page)).toHaveCount(0, { timeout: 60000 })
  }
  await expect(page.locator('main')).toContainText('1 photo · 1 video')
  // The video first.
  await page.locator('main ol > li').nth(1).getByRole('button', { name: 'Move up' }).click()
  await expect(page.getByText('Order saved')).toBeVisible()
  await page.reload({ waitUntil: 'networkidle' })
  await expect(page.locator('main ol > li').first(), 'the new order is kept').toContainText('E2E clinic clip')

  await page.goto(`${URLS.site}/skinclinic/gallery`, { waitUntil: 'networkidle' })
  const tiles = page.locator('main ul li button')
  await expect(tiles).toHaveCount(2)
  await expect(tiles.first()).toHaveAttribute('aria-label', 'Play E2E clinic clip')
  await tiles.first().click()
  const video = page.locator('[role=dialog] video')
  await expect(video).toBeVisible()
  const state = await video.evaluate(async (v) => {
    v.muted = true
    await v.play().catch(() => {})
    await new Promise((r) => setTimeout(r, 1500))
    return { error: v.error?.code ?? null, duration: v.duration, time: v.currentTime }
  })
  expect(state.error).toBeNull()
  expect(state.duration).toBeGreaterThan(1)
  expect(state.time, 'it plays').toBeGreaterThan(0.3)
  await page.keyboard.press('Escape')
  await expect(page.locator('[role=dialog]')).toHaveCount(0)
  expect(watch.problems()).toEqual([])
})
