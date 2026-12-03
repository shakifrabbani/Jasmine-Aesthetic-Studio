// Every route of the API (read from `php artisan route:list` when the test
// API starts), checked for the answers that protect the data:
//   - without a login, every non-public route answers 401;
//   - a till (POS login) is refused the admin and clinic areas;
//   - a clinic account is refused the studio's data, and the reverse;
//   - an unknown id answers 404, and an empty or nonsense request 4xx —
//     never 500, which would mean an unhandled error (and possibly a leak).
// Runs against the throwaway end-to-end database only.
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { ROOT, URLS, USERS } from '../support/config.mjs'
import { apiLogin } from '../support/helpers.js'

// Read here, when the tests are collected (before Playwright starts the test API): route:list needs no database.
const ROUTES = JSON.parse(execFileSync('php', ['artisan', 'route:list', '--json', '--path=api'], { cwd: join(ROOT, 'backend'), env: { ...process.env, DB_CONNECTION: 'sqlite', DB_DATABASE: ':memory:', CACHE_STORE: 'array' } }).toString())
  .flatMap((r) => r.method.split('|').filter((m) => m !== 'HEAD').map((method) => ({ method, uri: r.uri.replace(/^api\/v1/, ''), middleware: r.middleware ?? [] })))
const isPublic = (r) => !r.middleware.some((m) => /Authenticate/.test(m))
const PROTECTED = ROUTES.filter((r) => !isPublic(r))
// Answers that end the session being used, or act on the whole system with no input; checked separately.
const SKIP = new Set(['POST /auth/logout', 'POST /auth/refresh', 'POST /auth/logout-all'])
const BOGUS = '00000000-0000-4000-8000-000000000000'
// {resource} of the clinic's generic routes must name a real list (patients); every other placeholder an id that does not exist.
const fill = (uri) => uri.replace('{resource}', 'patients').replace(/\{[^}]+\}/g, BOGUS)
/** One request; when the API's rate limit is reached (429), waits as it says and asks again. */
async function send(request, token, { method, uri }, data, query = '') {
  for (;;) {
    const r = await request.fetch(`${URLS.api}${fill(uri)}${query}`, { method, data, headers: { Accept: 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, failOnStatusCode: false })
    if (r.status() !== 429) return r
    await new Promise((done) => setTimeout(done, (Number(r.headers()['retry-after'] ?? 5) + 1) * 1000))
  }
}

test('every route except the public website and sign-in needs a login', async ({ request }) => {
  test.setTimeout(600_000)
  const publicOnes = ROUTES.filter(isPublic).map((r) => r.uri)
  for (const uri of publicOnes) expect(uri, 'public routes are only the website, sign-in and ping').toMatch(/^\/(public\/|auth\/(login|forgot-password|reset-password)$|ping$)/)
  const wrong = []
  for (const route of PROTECTED) {
    const r = await send(request, null, route)
    if (r.status() !== 401) wrong.push(`${route.method} ${route.uri} → ${r.status()}`)
  }
  expect(wrong).toEqual([])
  expect(PROTECTED.length).toBeGreaterThan(300)
})

test('a till is refused everything outside the till', async ({ request }) => {
  test.setTimeout(600_000)
  const till = await apiLogin(request, USERS.till, { pos: true })
  const wrong = []
  const tillAreas = /^\/(pos\/|auth\/|clinic\/pos|clinic\/counter)/
  // What the POS app calls outside /pos (desktop-app/src/api/posApi.js), and reading the menu, which the public website also shows.
  const tillMayUse = new Set(['GET /customers', 'GET /staff', 'GET /services', 'GET /services/categories', 'GET /categories', 'POST /appointments/{appointment}/approve', 'POST /appointments/{appointment}/cancel', 'POST /appointments/{appointment}/no-show'])
  for (const route of PROTECTED.filter((r) => !tillAreas.test(r.uri) && !SKIP.has(`${r.method} ${r.uri}`) && !tillMayUse.has(`${r.method} ${r.uri}`))) {
    const status = (await send(request, till, route, {})).status()
    if (![401, 403, 404].includes(status)) wrong.push(`${route.method} ${route.uri} → ${status}`)
  }
  expect(wrong, 'admin routes a till could use').toEqual([])
})

test('the clinic and the studio cannot read each other', async ({ request }) => {
  test.setTimeout(600_000)
  const clinic = await apiLogin(request, USERS.clinicAdmin)
  const studio = await apiLogin(request, USERS.branchAdmin)
  const wrong = []
  for (const route of PROTECTED.filter((r) => r.method === 'GET' && !r.uri.includes('{'))) {
    const isClinic = route.uri.startsWith('/clinic')
    if (route.uri.startsWith('/auth') || route.uri === '/me' || route.uri.startsWith('/profile') || route.uri.startsWith('/notifications')) continue
    if (isClinic) {
      const s = (await send(request, studio, route)).status()
      if (s !== 403) wrong.push(`studio branch admin: ${route.uri} → ${s}`)
    } else if (!route.uri.startsWith('/pos')) {
      const s = (await send(request, clinic, route)).status()
      if (s !== 403) wrong.push(`clinic admin: ${route.uri} → ${s}`)
    }
  }
  expect(wrong).toEqual([])
})

test('unknown ids answer 404 and bad input 4xx — never a server error', async ({ request }) => {
  test.setTimeout(600_000)
  const owner = await apiLogin(request, USERS.owner)
  const errors = []
  for (const route of PROTECTED.filter((r) => !SKIP.has(`${r.method} ${r.uri}`))) {
    const r = await send(request, owner, route, route.method === 'GET' || route.method === 'DELETE' ? undefined : { name: '<script>alert(1)</script>', amount: 'abc', quantity: -5, email: "x' OR 1=1 --", date: 'not-a-date', uuids: ['nope'] })
    const status = r.status()
    if (status >= 500) errors.push(`${route.method} ${route.uri} → ${status} ${(await r.text()).slice(0, 160)}`)
    // {resource} names a list (patients), not a record: only a real id placeholder must not answer 200.
    else if (/\{(?!resource\})/.test(route.uri) && route.method !== 'POST' && status === 200) errors.push(`${route.method} ${route.uri} answered 200 for an id that does not exist`)
  }
  expect(errors).toEqual([])
})

test('lists accept odd searches, sorts and pages without breaking or leaking', async ({ request }) => {
  test.setTimeout(600_000)
  const owner = await apiLogin(request, USERS.owner)
  const lists = PROTECTED.filter((r) => r.method === 'GET' && !r.uri.includes('{') && !/export|pdf|download/.test(r.uri))
  const errors = []
  for (const route of lists) {
    for (const q of ['?search=%27%20OR%201%3D1--&sort=password&per_page=100000&page=-1&filter[role]=super_admin', '?search=%25%25%25&sort=-id%3Bdrop&per_page=abc&direction=sideways']) {
      const r = await send(request, owner, route, undefined, q)
      if (r.status() >= 500) errors.push(`${route.uri}?${q} → ${r.status()}`)
      const text = await r.text()
      if (/"password"\s*:|remember_token|SQLSTATE|stack trace|vendor\/laravel/i.test(text)) errors.push(`${route.uri}?${q} leaks: ${text.slice(0, 120)}`)
    }
  }
  expect(errors).toEqual([])
})
