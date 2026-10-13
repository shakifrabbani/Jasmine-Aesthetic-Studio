import { test } from 'node:test'
import assert from 'node:assert/strict'
import { loadBranchAppointments } from '../src/api/branchAppointments.js'
import { createLatestRequest } from '../src/lib/latestRequest.js'

const row = (uuid, branch = 'main') => ({ uuid, branch: { uuid: branch } })
const deferred = () => {
  let resolve, reject
  const promise = new Promise((yes, no) => { resolve = yes; reject = no })
  return { promise, resolve, reject }
}

test('loads every page from the branch-required endpoint with the selected date', async () => {
  const pages = [Array.from({ length: 100 }, (_, i) => row(`booking-${i}`)), [row('booking-100')]]
  const calls = []
  const result = await loadBranchAppointments(async (path, config) => {
    calls.push(config)
    assert.equal(path, '/pos/appointments')
    assert.equal(config.headers['X-Branch'], 'main')
    assert.equal(config.params.date_from, '2026-10-13')
    assert.equal(config.params.date_to, '2026-10-13')
    return { data: { data: pages[config.params.page - 1], meta: { last_page: 2 } } }
  }, 'main', { date_from: '2026-10-13', date_to: '2026-10-13' })
  assert.equal(result.length, 101)
  assert.deepEqual(calls.map((c) => c.params.page), [1, 2])
})

test('does not request an all-branches list when no branch is signed in', async () => {
  let called = false
  await assert.rejects(loadBranchAppointments(async () => { called = true }, null), /branch session/)
  assert.equal(called, false)
})

test('refuses another branch or unassigned appointment before displaying rows', async () => {
  for (const booking of [row('city-booking', 'city'), { uuid: 'unassigned' }]) {
    await assert.rejects(loadBranchAppointments(async () => ({ data: { data: [row('main-booking'), booking] } }), 'main'), /does not match/)
  }
})

test('stops paging when the date/branch request is cancelled', async () => {
  const controller = new AbortController()
  let calls = 0
  await assert.rejects(loadBranchAppointments(async () => {
    calls += 1
    controller.abort()
    return { data: { data: [row('main-booking')], meta: { last_page: 3 } } }
  }, 'main', {}, { signal: controller.signal }), { name: 'AbortError' })
  assert.equal(calls, 1)
})

test('empty branch book returns no rows', async () => {
  assert.deepEqual(await loadBranchAppointments(async () => ({ data: { data: [], meta: { last_page: 1 } } }), 'main'), [])
})

test('failed later page rejects rather than silently displaying an incomplete book', async () => {
  await assert.rejects(loadBranchAppointments(async (_path, { params }) => {
    if (params.page === 2) throw new Error('offline')
    return { data: { data: [row('main-booking')], meta: { last_page: 2 } } }
  }, 'main'), /offline/)
})

test('late old-date response cannot replace the newly selected date', async () => {
  const request = createLatestRequest()
  const old = deferred()
  const values = []
  let oldSignal
  const first = request.run(({ signal }) => { oldSignal = signal; return old.promise }, (v) => values.push(v), assert.fail)
  await request.run(async () => 'new-date', (v) => values.push(v), assert.fail)
  old.resolve('old-date')
  await first
  assert.equal(oldSignal.aborted, true)
  assert.deepEqual(values, ['new-date'])
})

test('unmount/sign-out prevents a late result or error updating the screen', async () => {
  for (const fail of [false, true]) {
    const request = createLatestRequest()
    const pending = deferred()
    const running = request.run(() => pending.promise, assert.fail, assert.fail)
    request.cancel()
    if (fail) pending.reject(new Error('old-session'))
    else pending.resolve('old-session')
    await running
  }
})

test('a current error is surfaced and a later refresh can recover', async () => {
  const request = createLatestRequest()
  const events = []
  await request.run(async () => { throw new Error('offline') }, assert.fail, (err) => events.push(err.message))
  await request.run(async () => 'fresh-booking', (data) => events.push(data), assert.fail)
  assert.deepEqual(events, ['offline', 'fresh-booking'])
})
