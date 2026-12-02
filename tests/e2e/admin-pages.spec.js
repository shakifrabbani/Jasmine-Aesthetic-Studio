// Every page of the admin panel that each kind of account sees in its menu:
// it opens without a script error, a failed (5xx) or throttled (429) API
// call, an error message, or a layout fault. The menu itself is read from the
// panel, so a page added later is covered without changing this file.
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { ROOT, URLS, USERS } from '../support/config.mjs'
import { adminAs, layoutFaults, watchPage } from '../support/helpers.js'

const SHOTS = join(ROOT, 'test-results', 'screenshots', 'admin')
mkdirSync(SHOTS, { recursive: true })

/** The menu links of the signed-in account on one tab of the panel, as paths. */
async function menu(page, start) {
  await page.goto(URLS.admin + start, { waitUntil: 'networkidle' })
  await expect(page.locator('aside a').first()).toBeVisible()
  const base = new URL(URLS.admin).pathname
  return [...new Set(await page.locator('aside a[href]').evaluateAll((as) => as.map((a) => new URL(a.href).pathname)))].map((p) => p.slice(base.length) || '/')
}

const ACCOUNTS = [
  ['owner, studio tab', USERS.owner, '/', [[1440, 900], [1024, 768], [390, 844]]],
  ['owner, clinic tab', USERS.owner, '/clinic', [[1440, 900], [1024, 768], [390, 844]]],
  ['studio branch admin', USERS.branchAdmin, '/', [[1440, 900]]],
  ['clinic admin', USERS.clinicAdmin, '/clinic', [[1440, 900]]],
  ['clinic receptionist', USERS.receptionist, '/clinic', [[1440, 900]]],
  ['clinic doctor', USERS.doctor, '/clinic', [[1440, 900]]],
  ['clinic pharmacist', USERS.pharmacist, '/clinic', [[1440, 900]]],
]

for (const [label, email, start, sizes] of ACCOUNTS) {
  test(`${label}: every page in the menu opens cleanly`, async ({ page }) => {
    test.setTimeout(1_200_000)
    const watch = watchPage(page)
    await adminAs(page, email)
    const paths = await menu(page, start)
    expect(paths.length, 'menu items').toBeGreaterThan(3)
    const faults = []
    for (const path of paths) {
      for (const [width, height] of sizes) {
        await page.setViewportSize({ width, height })
        await page.goto(URLS.admin + path, { waitUntil: 'networkidle' })
        await page.waitForTimeout(300)
        const text = await page.locator('main').innerText().catch(() => '')
        if (/Not available|does not include this page|Something went wrong|could not be loaded|Page not found/i.test(text)) faults.push(`${path} @${width}: "${text.slice(0, 120).replace(/\s+/g, ' ')}"`)
        for (const f of await layoutFaults(page, { cutOff: true })) {
          // Demo records of the seeded media library point at files the seeders do not create.
          if (path === '/media-library' && /image not loaded: .*\/media-library\//.test(f)) continue
          faults.push(`${path} @${width}: ${f}`)
        }
        // A record for review, not a check: a slow screenshot under load must not fail the test.
        if (label.startsWith('owner') && width !== 1024) await page.screenshot({ path: join(SHOTS, `${label.replace(/\W+/g, '-')}${path.replace(/\W+/g, '-')}-${width}.png`), timeout: 30_000 }).catch(() => {})
      }
    }
    console.log(`${label}: ${paths.length} pages × ${sizes.length} sizes`)
    expect([...new Set(faults)], 'pages with faults').toEqual([])
    expect(watch.problems(), 'errors while loading').toEqual([])
  })
}
