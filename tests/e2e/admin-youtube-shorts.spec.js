import { expect, test } from '@playwright/test'
import { URLS, USERS } from '../support/config.mjs'
import { adminAs } from '../support/helpers.js'

test('clinic admin adds, edits, hides and deletes a Short', async ({ page }) => {
  await adminAs(page, USERS.clinicAdmin)
  await page.goto(`${URLS.admin}/clinic/youtube-shorts`)
  await expect(page.getByRole('heading', { name: 'YouTube Shorts' })).toBeVisible()
  await page.getByRole('button', { name: 'New YouTube Short', exact: true }).click()
  await page.getByLabel('Title *', { exact: true }).fill('Browser test Short')
  await page.getByLabel('YouTube link *', { exact: true }).fill('https://youtu.be/abcdefghijk')
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  let row = page.getByRole('row').filter({ hasText: 'Browser test Short' })
  await expect(row).toBeVisible()
  await row.getByRole('button', { name: 'Edit', exact: true }).click()
  await page.getByLabel('Title *', { exact: true }).fill('Edited browser Short')
  await page.getByLabel('Show on the website').uncheck()
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  row = page.getByRole('row').filter({ hasText: 'Edited browser Short' })
  await expect(row).toContainText('No')
  const publicResponse = await page.request.get(`${URLS.api}/public/clinic`)
  expect(
    (await publicResponse.json()).data.youtube_shorts.some((s) => s.video_id === 'abcdefghijk'),
  ).toBe(false)
  await row.getByRole('button', { name: 'Delete', exact: true }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Delete', exact: true }).click()
  await expect(row).toHaveCount(0)
})
