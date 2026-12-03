// Helpers shared by the browser tests.
import { expect } from '@playwright/test'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { PASSWORD, URLS, WORK } from './config.mjs'

/**
 * Collects what goes wrong on a page while a test runs: uncaught exceptions,
 * console errors, and API answers of 500 and above (a 4xx can be expected, a
 * 5xx never is). Call `problems()` at the end and expect it to be empty.
 */
export function watchPage(page, { ignore = [] } = {}) {
  const found = []
  const skip = (text) => ignore.some((rx) => rx.test(text))
  page.on('pageerror', (e) => !skip(e.message) && found.push(`exception: ${e.message.split('\n')[0]}`))
  page.on('console', (m) => {
    if (m.type() !== 'error') return
    const text = `${m.text()} ${m.location()?.url ?? ''}`
    // A failed request is reported by the response handler below, with its status.
    if (/Failed to load resource/.test(text) || skip(text)) return
    found.push(`console: ${text.slice(0, 220)}`)
  })
  page.on('response', (r) => {
    if (r.status() >= 500 || (r.status() === 429 && !skip('429'))) found.push(`${r.status()} ${r.request().method()} ${r.url().replace(/^https?:\/\/[^/]+/, '')}`)
  })
  page.on('requestfailed', (r) => {
    const t = `${r.failure()?.errorText} ${r.url()}`
    // Navigating away aborts what was still loading; that is not a fault.
    if (!/ERR_ABORTED|NS_BINDING_ABORTED/.test(t) && !skip(t)) found.push(`request failed: ${t.slice(0, 200)}`)
  })
  return { problems: () => [...new Set(found)] }
}

/** Scrolls the whole page, so lazy images and on-scroll sections load. */
export async function scrollThrough(page) {
  await page.evaluate(async () => {
    for (let y = 0; y < document.body.scrollHeight; y += 600) {
      window.scrollTo({ top: y, behavior: 'instant' })
      await new Promise((r) => setTimeout(r, 90))
    }
    window.scrollTo({ top: 0, behavior: 'instant' })
  })
  await page.waitForLoadState('networkidle').catch(() => {})
}

/**
 * Layout faults at the current size: the page scrolling sideways (and which
 * elements stick out), images that did not load, images squashed out of their
 * proportions, and visible buttons or links with no accessible name.
 */
export async function layoutFaults(page, { cutOff = false } = {}) {
  return page.evaluate((cutOff) => {
    const out = []
    const width = document.documentElement.clientWidth
    // Controls and text cut off at the right edge by a container that hides
    // what overflows (not one that scrolls): out of reach on a small screen.
    // Off for the public websites, whose carousels park slides off-screen on purpose.
    if (cutOff) {
      const scrolls = (el) => {
        for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) if (/auto|scroll/.test(getComputedStyle(p).overflowX)) return true
        return false
      }
      const cut = [...document.querySelectorAll('main button, main input, main select, main a, main h1, main h2, main h3, main p, main label')]
        .filter((e) => {
          const r = e.getBoundingClientRect()
          return r.width > 0 && r.height > 0 && r.left < width && r.right > width + 2 && !scrolls(e) && getComputedStyle(e).visibility !== 'hidden'
        })
        .slice(0, 3)
        .map((e) => `${e.tagName.toLowerCase()} "${(e.textContent || e.getAttribute('aria-label') || e.type || '').trim().slice(0, 30)}"`)
      if (cut.length) out.push(`cut off at the right edge: ${cut.join(' | ')}`)
    }
    if (document.documentElement.scrollWidth > width + 1) {
      const clipped = (el) => {
        for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) if (/hidden|clip|auto|scroll/.test(getComputedStyle(p).overflowX)) return true
        return false
      }
      const wide = [...document.querySelectorAll('body *')]
        .filter((e) => {
          const r = e.getBoundingClientRect()
          return r.width > 0 && r.right > width + 1 && !clipped(e)
        })
        .slice(0, 3)
        .map((e) => `${e.tagName.toLowerCase()}.${String(e.className?.baseVal ?? e.className).slice(0, 60)}`)
      out.push(`scrolls sideways: ${document.documentElement.scrollWidth}px > ${width}px (${wide.join(' | ')})`)
    }
    for (const img of document.querySelectorAll('img')) {
      const r = img.getBoundingClientRect()
      if (!r.width || !r.height || getComputedStyle(img).visibility === 'hidden') continue
      if (img.complete && img.naturalWidth === 0) out.push(`image not loaded: ${img.currentSrc || img.src}`)
      else if (img.naturalWidth && getComputedStyle(img).objectFit === 'fill') {
        const drawn = r.width / r.height
        const real = img.naturalWidth / img.naturalHeight
        if (Math.abs(drawn / real - 1) > 0.06) out.push(`image squashed (${real.toFixed(2)} drawn as ${drawn.toFixed(2)}): ${(img.currentSrc || img.src).slice(-60)}`)
      }
    }
    for (const el of document.querySelectorAll('a[href], button')) {
      const r = el.getBoundingClientRect()
      if (!r.width || !r.height || getComputedStyle(el).visibility === 'hidden') continue
      const name = (el.getAttribute('aria-label') || el.textContent || el.getAttribute('title') || el.querySelector('img[alt]')?.alt || '').trim()
      if (!name) out.push(`no accessible name: ${el.outerHTML.slice(0, 100)}`)
    }
    if (/something went wrong|unexpected error/i.test(document.body.innerText)) out.push('error message on the page')
    return out
  }, cutOff)
}

/**
 * Signs in through the API and returns the token (one request, not the login
 * form). Each account signs in once per run and every test and worker reuses
 * that token (test-results/.e2e/tokens.json): the API allows 5 sign-ins a
 * minute per account, and many tests act as the same owner.
 */
export async function apiLogin(request, email, { pos = false } = {}) {
  const key = `${pos ? 'pos' : 'admin'}:${email}`
  const file = join(WORK, 'tokens.json')
  const read = () => (existsSync(file) ? JSON.parse(readFileSync(file, 'utf8') || '{}') : {})
  const known = read()[key]
  if (known) return known
  const r = await request.post(`${URLS.api}/auth/login`, { data: { email, password: PASSWORD, client: pos ? 'pos' : 'admin' }, headers: { Accept: 'application/json' } })
  expect(r.status(), `login of ${email}`).toBe(200)
  const token = (await r.json()).data.token
  writeFileSync(file, JSON.stringify({ ...read(), [key]: token }))
  return token
}

/** Opens the admin panel already signed in as `email`, by the token the panel keeps. */
export async function adminAs(page, email) {
  const token = await apiLogin(page.request, email)
  await page.goto(`${URLS.admin}/login`)
  await page.evaluate((t) => localStorage.setItem('admin_access_token', t), token)
  return token
}
