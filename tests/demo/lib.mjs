// Shared by the demo-data scripts: API calls against the ISOLATED test API
// (tests/support/start-api.mjs, a throwaway SQLite database), and a test log
// where every step is recorded with what was expected and what happened.
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { PASSWORD, ROOT, URLS } from '../support/config.mjs'

if (!/^http:\/\/127\.0\.0\.1:/.test(URLS.api)) throw new Error('The demo scripts only run against the local, isolated test API.')

export const OUT = join(ROOT, 'test-results', 'demo')
mkdirSync(OUT, { recursive: true })

const tokens = {}
export async function login(email, client = 'admin') {
  const key = `${client}:${email}`
  if (tokens[key]) return tokens[key]
  const r = await fetch(`${URLS.api}/auth/login`, { method: 'POST', headers: { Accept: 'application/json', 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password: PASSWORD, client }) })
  const body = await r.json()
  if (r.status !== 200) throw new Error(`login ${email}: ${r.status} ${JSON.stringify(body).slice(0, 200)}`)
  tokens[key] = body.data.token
  return tokens[key]
}

/** One API call: { status, body, data }. */
export async function api(token, method, path, data, headers = {}) {
  const r = await fetch(`${URLS.api}${path}`, {
    method,
    headers: { Accept: 'application/json', ...(data ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}), ...headers },
    body: data ? JSON.stringify(data) : undefined,
  })
  const body = await r.json().catch(() => null)
  return { status: r.status, body, data: body?.data }
}

/** Every request the scripts make goes through here so failures are counted, never hidden. */
export const results = []
let counter = 0

/**
 * A test step. `fn` returns { actual, pass } (or throws). Recorded with an ID,
 * the module, feature, steps and expected result, PASS or FAIL.
 */
export async function step(module, feature, steps, expected, fn) {
  const id = `${module.slice(0, 3).toUpperCase()}-${String(++counter).padStart(3, '0')}`
  let actual
  let pass
  try {
    ;({ actual, pass } = await fn())
  } catch (e) {
    actual = `Error: ${e.message}`
    pass = false
  }
  results.push({ id, module, feature, steps, expected, actual: String(actual).slice(0, 400), status: pass ? 'PASS' : 'FAIL' })
  console.log(`${pass ? 'PASS' : 'FAIL'} ${id} ${module} · ${feature}: ${String(actual).slice(0, 160)}`)
  return pass
}

/** A create that must answer 201 (or 200): returns the record, or throws with the API's answer. */
export async function create(token, path, data, headers) {
  const r = await api(token, 'POST', path, data, headers)
  if (r.status !== 201 && r.status !== 200) throw new Error(`POST ${path} → ${r.status} ${JSON.stringify(r.body?.errors ?? r.body?.message ?? r.body).slice(0, 250)}`)
  return r.data
}

export function save(name) {
  writeFileSync(join(OUT, `${name}.json`), JSON.stringify(results, null, 2))
  const by = (s) => results.filter((r) => r.status === s).length
  console.log(`\n${name}: ${results.length} steps, ${by('PASS')} passed, ${by('FAIL')} failed`)
}

export const iso = (d) => d.toISOString().slice(0, 10)
export const days = (n) => new Date(Date.now() + n * 864e5)
/** "2026-12-05 11:30" in Pakistan time, as the forms send it. */
export const at = (dayOffset, hour, minute = 0) => {
  const d = new Date(Date.now() + dayOffset * 864e5 + 5 * 3600e3)
  return `${d.toISOString().slice(0, 10)} ${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`
}
export const pick = (list, i) => list[i % list.length]
