// Every public page of both websites (and the gateway in front of them), at
// every screen size in the QA plan: the page renders, nothing scrolls
// sideways, every picture loads undistorted, every button and link has a
// name, and there are no script errors or failed API calls.
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { ROOT, URLS, VIEWPORTS } from '../support/config.mjs'
import { layoutFaults, scrollThrough, watchPage } from '../support/helpers.js'

const PAGES = {
  gateway: ['/', /Jasmine/i],
  // Jasmine Aesthetic Studio
  'studio-home': ['/aestheticstudio', /Aesthetic Studio|Jasmine/i],
  'studio-services': ['/aestheticstudio/services', /Services/i],
  'studio-deals': ['/aestheticstudio/deals', /Deals|Packages/i],
  'studio-education': ['/aestheticstudio/education', /Academy|Education|Course/i],
  'studio-about': ['/aestheticstudio/about', /About/i],
  'studio-book': ['/aestheticstudio/book', /Book/i],
  'studio-privacy': ['/aestheticstudio/privacy', /Privacy/i],
  'studio-terms': ['/aestheticstudio/terms', /Terms/i],
  'studio-404': ['/aestheticstudio/no-such-page', /not found|404|doesn.t exist/i],
  // Jasmine Skin Clinic
  'clinic-home': ['/skinclinic', /Science|Radiance|Skin Clinic/i],
  'clinic-treatments': ['/skinclinic/treatments', /Treatments/i],
  'clinic-packages': ['/skinclinic/packages', /Packages/i],
  'clinic-doctors': ['/skinclinic/doctors', /Doctors/i],
  'clinic-gallery': ['/skinclinic/gallery', /Gallery/i],
  'clinic-about': ['/skinclinic/about', /About|Story/i],
  'clinic-contact': ['/skinclinic/contact', /Contact|Visit/i],
  'clinic-book': ['/skinclinic/book', /Book/i],
  'clinic-404': ['/skinclinic/no-such-page', /not found|404|doesn.t exist/i],
}

const SHOTS = join(ROOT, 'test-results', 'screenshots', 'site')
mkdirSync(SHOTS, { recursive: true })

for (const [name, [path, heading]] of Object.entries(PAGES)) {
  test(`${name} (${path}) at ${VIEWPORTS.length} screen sizes`, async ({ page }) => {
    test.setTimeout(240_000)
    const watch = watchPage(page)
    const faults = []
    for (const [width, height] of VIEWPORTS) {
      await page.setViewportSize({ width, height })
      await page.goto(URLS.site + path, { waitUntil: 'networkidle' })
      await expect(page.locator('h1, h2').first(), `${name} has a heading`).toBeVisible()
      await expect(page.locator('body')).toContainText(heading)
      await scrollThrough(page)
      for (const f of await layoutFaults(page)) faults.push(`${width}×${height}: ${f}`)
      if (width === 1440 || width === 390) await page.screenshot({ path: join(SHOTS, `${name}-${width}.png`), fullPage: true })
    }
    expect([...new Set(faults)], 'layout faults').toEqual([])
    expect(watch.problems(), 'errors while loading').toEqual([])
  })
}
