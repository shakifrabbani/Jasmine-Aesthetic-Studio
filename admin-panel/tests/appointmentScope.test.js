import { test } from 'node:test'
import assert from 'node:assert/strict'
import { QueryClient, QueryObserver, keepPreviousData } from '@tanstack/react-query'
import { selectAppointmentScope, scopedAppointmentOptions } from '../src/services/branch/appointmentScope.js'

const scope = (role, branch, uuid = role) => selectAppointmentScope({
  auth: { user: { uuid, role, branch: { uuid: branch } } },
  branch: { selectedBranchUuid: branch },
})
const options = (identity, queryFn, page = 1) => scopedAppointmentOptions(identity, {
  queryKey: ['appointments', 'list', { page }], queryFn, placeholderData: keepPreviousData,
})
const client = () => new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity, staleTime: 60000 } } })

// The old shared key reproduces the reported leak without a server request.
test('regression: a shared fresh cache returns all bookings to the next branch', async () => {
  const cache = client()
  try {
    const queryKey = ['appointments', 'list', { page: 1 }]
    await cache.fetchQuery({ queryKey, queryFn: async () => ['main', 'city'] })
    assert.deepEqual(await cache.fetchQuery({ queryKey, queryFn: async () => ['main'] }), ['main', 'city'])
  } finally { cache.clear() }
})

test('main, city and super admin read only their own cached result', async () => {
  const cache = client()
  try {
    for (const [identity, rows] of [
      [scope('super_admin', null), ['main', 'city']],
      [scope('branch_admin', 'main'), ['main']],
      [scope('branch_admin', 'city'), ['city']],
      [scope('super_admin', 'main'), ['main']],
    ]) {
      assert.deepEqual(await cache.fetchQuery(options(identity, async () => rows)), rows)
    }
  } finally { cache.clear() }
})

test('branch admin scope ignores another branch selected by the previous owner session', () => {
  const state = { auth: { user: { uuid: 'admin', role: 'branch_admin', branch: { uuid: 'main' } } }, branch: { selectedBranchUuid: 'city' } }
  assert.deepEqual(JSON.parse(selectAppointmentScope(state)), ['admin', 'branch_admin', 'main'])
  assert.notEqual(scope('branch_admin', 'main', 'first'), scope('branch_admin', 'main', 'second'))
})

test('switching branches hides old rows while waiting and after a failed request', async () => {
  const cache = client()
  const all = options(scope('super_admin', null), async () => ['main', 'city'])
  await cache.fetchQuery(all)
  const observer = new QueryObserver(cache, all)
  const unsubscribe = observer.subscribe(() => {})
  try {
    let reject
    const pending = new Promise((_, fail) => { reject = fail })
    observer.setOptions(options(scope('super_admin', 'main'), () => pending))
    assert.equal(observer.getCurrentResult().data, undefined)
    reject(new Error('offline'))
    await new Promise((resolve) => setTimeout(resolve, 0))
    assert.equal(observer.getCurrentResult().status, 'error')
    assert.equal(observer.getCurrentResult().data, undefined)
  } finally { unsubscribe(); cache.clear() }
})

test('a late all-branches response cannot populate the main branch cache', async () => {
  const cache = client()
  try {
    let finish
    const pending = new Promise((resolve) => { finish = resolve })
    const oldRequest = cache.fetchQuery(options(scope('super_admin', null), () => pending))
    const main = options(scope('super_admin', 'main'), async () => ['main'])
    await cache.fetchQuery(main)
    finish(['main', 'city'])
    await oldRequest
    assert.deepEqual(cache.getQueryData(main.queryKey), ['main'])
  } finally { cache.clear() }
})

test('pagination keeps previous rows only within the same branch', async () => {
  const cache = client()
  const identity = scope('branch_admin', 'main')
  const first = options(identity, async () => ['main-page-1'])
  await cache.fetchQuery(first)
  const observer = new QueryObserver(cache, first)
  const unsubscribe = observer.subscribe(() => {})
  try {
    observer.setOptions(options(identity, () => new Promise(() => {}), 2))
    assert.deepEqual(observer.getCurrentResult().data, ['main-page-1'])
    assert.equal(observer.getCurrentResult().isPlaceholderData, true)
    observer.setOptions(options(scope('branch_admin', 'city'), () => new Promise(() => {}), 2))
    assert.equal(observer.getCurrentResult().data, undefined)
  } finally { unsubscribe(); cache.clear() }
})
