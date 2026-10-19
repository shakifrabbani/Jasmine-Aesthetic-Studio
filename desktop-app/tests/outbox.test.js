import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { createStore } from '../electron/store.js'
import { KIND, backoffMs, classifyFailure, createSyncRunner, syncOnce, syncStatus } from '../src/lib/outbox.js'

const SCOPE = 'https://api.example|branch-main|till-login'
const offline = () => Object.assign(new Error('Network Error'), { response: undefined })
const http = (status, data = {}) => Object.assign(new Error(`HTTP ${status}`), { response: { status, data } })

function withStore(fn) {
  const dir = mkdtempSync(path.join(tmpdir(), 'pos-store-'))
  const file = path.join(dir, 'pos-local.db')
  // A stand-in for safeStorage: values must never be stored in the clear.
  const seal = (s) => 'enc:' + Buffer.from(s).toString('base64')
  const open = (s) => Buffer.from(s.slice(4), 'base64').toString()
  const store = createStore(file, { seal, open })
  return Promise.resolve(fn(store, { file, reopen: () => createStore(file, { seal, open }) })).finally(() => {
    store.close()
    rmSync(dir, { recursive: true, force: true })
  })
}

const deps = (store, send, extra = {}) => ({
  list: async () => store.outboxList(SCOPE),
  update: async (id, patch) => store.outboxUpdate(SCOPE, id, patch),
  send,
  ...extra,
})

test('a transaction is stored before it is sent, and survives a restart', () =>
  withStore(async (store, { reopen }) => {
    store.outboxAdd(SCOPE, { client_uuid: 'sale-1', kind: KIND.checkout, session_ref: 'day-1', payload: { name: 'Ayesha', phone: '03001234567', payment_method: 'cash' } })
    store.kvSet(SCOPE, 'tabs', { tabs: [{ id: 't1' }] })
    store.close()

    const again = reopen()
    const [row] = again.outboxList(SCOPE)
    assert.equal(row.status, 'pending')
    assert.equal(row.payload.name, 'Ayesha')
    assert.deepEqual(again.kvGet(SCOPE, 'tabs'), { tabs: [{ id: 't1' }] })
    again.close()
  }))

test('adding the same transaction twice keeps one row; another branch can never claim it', () =>
  withStore(async (store) => {
    const a = store.outboxAdd(SCOPE, { client_uuid: 'sale-1', kind: KIND.checkout, payload: { total: 1 } })
    const b = store.outboxAdd(SCOPE, { client_uuid: 'sale-1', kind: KIND.checkout, payload: { total: 999 } })
    assert.equal(a.id, b.id)
    assert.equal(b.payload.total, 1)
    assert.throws(() => store.outboxAdd('https://api.example|branch-city|till-login', { client_uuid: 'sale-1', kind: KIND.checkout, payload: {} }))
    assert.equal(store.outboxList('https://api.example|branch-city|till-login').length, 0)
  }))

test('rows are sent oldest first, each exactly once, and acknowledged', () =>
  withStore(async (store) => {
    store.outboxAdd(SCOPE, { client_uuid: 'open-1', kind: KIND.open, session_ref: 'open-1', payload: { opening_cash: 5000 } })
    store.outboxAdd(SCOPE, { client_uuid: 'sale-1', kind: KIND.checkout, session_ref: 'open-1', depends_on: 'open-1', payload: {} })
    store.outboxAdd(SCOPE, { client_uuid: 'sale-2', kind: KIND.checkout, session_ref: 'open-1', depends_on: 'open-1', payload: {} })
    const sent = []
    const send = async (row, { sessionUuid }) => {
      sent.push([row.client_uuid, sessionUuid])
      return row.kind === KIND.open ? { uuid: 'server-session' } : { invoice: { invoice_number: `INV-${row.client_uuid}` } }
    }

    const result = await syncOnce(deps(store, send))
    assert.deepEqual(result, { sent: 3, rejected: 0, stoppedBy: null, error: null })
    assert.deepEqual(sent, [['open-1', null], ['sale-1', 'server-session'], ['sale-2', 'server-session']])
    assert.deepEqual(store.outboxList(SCOPE).map((r) => r.status), ['synced', 'synced', 'synced'])

    // A second pass sends nothing again.
    await syncOnce(deps(store, send))
    assert.equal(sent.length, 3)
  }))

test('losing the connection mid-queue stops the run; the rest waits, untouched', () =>
  withStore(async (store) => {
    for (const id of ['a', 'b', 'c']) store.outboxAdd(SCOPE, { client_uuid: id, kind: KIND.movement, session_ref: 's', payload: {} })
    let calls = 0
    const send = async () => {
      calls += 1
      if (calls === 2) throw offline()
      return {}
    }
    const result = await syncOnce(deps(store, send, { resolveSession: () => 'server-s' }))
    assert.equal(result.stoppedBy, 'offline')
    assert.deepEqual(store.outboxList(SCOPE).map((r) => r.status), ['synced', 'pending', 'pending'])

    // Back online: picks up where it left off.
    await syncOnce(deps(store, async () => ({}), { resolveSession: () => 'server-s' }))
    assert.deepEqual(store.outboxList(SCOPE).map((r) => r.status), ['synced', 'synced', 'synced'])
  }))

test('a lost reply is safe: the row is sent again with the same id and the server answers once', () =>
  withStore(async (store) => {
    store.outboxAdd(SCOPE, { client_uuid: 'sale-1', kind: KIND.checkout, session_ref: 's', payload: {} })
    const server = new Map()
    let dropReply = true
    const send = async (row) => {
      if (!server.has(row.client_uuid)) server.set(row.client_uuid, `INV-${server.size + 1}`)
      if (dropReply) {
        dropReply = false
        throw offline() // recorded on the server, reply lost
      }
      return { invoice: { invoice_number: server.get(row.client_uuid) } }
    }
    await syncOnce(deps(store, send, { resolveSession: () => 'srv' }))
    await syncOnce(deps(store, send, { resolveSession: () => 'srv' }))
    assert.equal(server.size, 1)
    assert.equal(store.outboxList(SCOPE)[0].response.invoice.invoice_number, 'INV-1')
  }))

test('server trouble backs off; a refusal is kept for reconciliation and its dependants are blocked', () =>
  withStore(async (store) => {
    let t = Date.parse('2026-10-18T10:00:00Z')
    const now = () => t
    store.outboxAdd(SCOPE, { client_uuid: 'open-1', kind: KIND.open, session_ref: 'open-1', payload: {} })
    store.outboxAdd(SCOPE, { client_uuid: 'sale-1', kind: KIND.checkout, session_ref: 'open-1', depends_on: 'open-1', payload: {} })
    store.outboxAdd(SCOPE, { client_uuid: 'other', kind: KIND.movement, session_ref: 'adopted', payload: {} })

    const r1 = await syncOnce(deps(store, async () => Promise.reject(http(503)), { now }))
    assert.equal(r1.stoppedBy, 'retry')
    const head = store.outboxList(SCOPE)[0]
    assert.equal(head.attempts, 1)
    assert.equal(head.next_attempt_at, new Date(t + backoffMs(1)).toISOString())

    // Still in its back-off: nothing is sent.
    let sends = 0
    const r2 = await syncOnce(deps(store, async () => (sends += 1), { now }))
    assert.equal(r2.stoppedBy, 'waiting')
    assert.equal(sends, 0)

    t += backoffMs(1) + 1
    const refuse = async (row) => {
      if (row.kind === KIND.open) throw http(422, { message: 'The given data was invalid.', errors: { counter: ['Counter 1 is already open.'] } })
      return {}
    }
    const r3 = await syncOnce(deps(store, refuse, { now, resolveSession: (ref) => (ref === 'adopted' ? 'srv-adopted' : null) }))
    assert.equal(r3.rejected, 2)
    const rows = store.outboxList(SCOPE)
    assert.deepEqual(rows.map((r) => r.status), ['rejected', 'blocked', 'synced'])
    assert.equal(rows[0].last_error.message, 'Counter 1 is already open.')
    assert.match(rows[1].last_error.message, /Day Open/)
    // Nothing was deleted, and a synced row can't be moved back.
    assert.equal(store.outboxUpdate(SCOPE, rows[2].id, { status: 'pending' }).status, 'synced')
  }))

test("a refusal the cashier saw at the counter is dismissed, not left for reconciliation", () =>
  withStore(async (store) => {
    store.outboxAdd(SCOPE, { client_uuid: 'card-sale', kind: KIND.checkout, session_ref: 's', payload: {}, meta: { interactive: true } })
    await syncOnce(deps(store, async () => Promise.reject(http(422, { errors: { phone: ['Enter a real phone number.'] } })), { resolveSession: () => 'srv' }))
    assert.equal(store.outboxList(SCOPE)[0].status, 'dismissed')

    // Rung up offline (first try failed), refused later → reconciliation.
    store.outboxAdd(SCOPE, { client_uuid: 'cash-sale', kind: KIND.checkout, session_ref: 's', payload: {}, meta: { interactive: true } })
    await syncOnce(deps(store, async () => Promise.reject(offline()), { resolveSession: () => 'srv' }))
    await syncOnce(deps(store, async () => Promise.reject(http(422, {})), { resolveSession: () => 'srv' }))
    assert.equal(store.outboxList(SCOPE)[1].status, 'rejected')
  }))

test('a revoked login stops the sync without touching the queue', () =>
  withStore(async (store) => {
    store.outboxAdd(SCOPE, { client_uuid: 'a', kind: KIND.movement, session_ref: 's', payload: {} })
    const result = await syncOnce(deps(store, async () => Promise.reject(http(401)), { resolveSession: () => 'srv' }))
    assert.equal(result.stoppedBy, 'auth')
    assert.equal(store.outboxList(SCOPE)[0].status, 'pending')
  }))

test('values are encrypted at rest', () =>
  withStore(async (store, { file }) => {
    store.outboxAdd(SCOPE, { client_uuid: 'x', kind: KIND.checkout, payload: { name: 'Zainab Secret', phone: '03219876543' } })
    store.kvSet(SCOPE, 'catalog', { staff: [{ name: 'Sana Iqbal' }] })
    store.close()
    const { readFileSync } = await import('node:fs')
    const raw = readFileSync(file).toString('latin1') + readFileSync(file + '-wal', { flag: 'a+' }).toString('latin1')
    for (const secret of ['Zainab Secret', '03219876543', 'Sana Iqbal']) assert.equal(raw.includes(secret), false, secret)
  }))

test('waiting rows are counted per login, for the sign-in screen', () =>
  withStore(async (store) => {
    store.outboxAdd(SCOPE, { client_uuid: 'a', kind: KIND.checkout, payload: {} })
    store.outboxAdd('other|scope|x', { client_uuid: 'b', kind: KIND.checkout, payload: {} })
    const done = store.outboxAdd(SCOPE, { client_uuid: 'c', kind: KIND.checkout, payload: {} })
    store.outboxUpdate(SCOPE, done.id, { status: 'synced', synced_at: new Date().toISOString() })
    assert.deepEqual(store.outboxWaiting(), { [SCOPE]: { pending: 1, rejected: 0, blocked: 0 }, 'other|scope|x': { pending: 1, rejected: 0, blocked: 0 } })
  }))

test('failures are classified by what they mean for the row', () => {
  assert.equal(classifyFailure(offline()), 'offline')
  assert.equal(classifyFailure(http(401)), 'auth')
  for (const s of [429, 500, 502, 503]) assert.equal(classifyFailure(http(s)), 'retry', String(s))
  for (const s of [403, 404, 409, 422]) assert.equal(classifyFailure(http(s)), 'rejected', String(s))
  assert.ok(backoffMs(1) < backoffMs(2) && backoffMs(50) === 5 * 60_000)
})

test('only one sync runs at a time, and a row added mid-run is picked up by the next', async () => {
  let active = 0
  let maxActive = 0
  let passes = 0
  const runner = createSyncRunner(async () => {
    active += 1
    maxActive = Math.max(maxActive, active)
    await new Promise((r) => setTimeout(r, 10))
    active -= 1
    return ++passes
  })
  const results = await Promise.all([runner.run(), runner.run(), runner.run(), runner.run()])
  assert.equal(maxActive, 1)
  assert.equal(passes, 2)
  assert.deepEqual(results, [1, 2, 2, 2])
})

test('the status pill reflects connection, queue and refusals', () => {
  const rows = (...statuses) => statuses.map((status) => ({ status }))
  assert.equal(syncStatus({ connection: 'offline', syncing: false, rows: rows('pending') }).state, 'offline')
  assert.equal(syncStatus({ connection: 'online', syncing: true, rows: rows('pending') }).state, 'syncing')
  assert.equal(syncStatus({ connection: 'online', syncing: false, lastStop: 'retry', rows: rows('pending') }).state, 'failed')
  assert.equal(syncStatus({ connection: 'online', syncing: false, rows: rows('pending') }).state, 'pending')
  assert.deepEqual(syncStatus({ connection: 'online', syncing: false, rows: rows('synced', 'rejected', 'blocked') }), { state: 'online', pending: 0, needsReconciliation: 2 })
})
