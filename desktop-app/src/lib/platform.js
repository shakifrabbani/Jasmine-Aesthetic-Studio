/**
 * The POS UI's only door to the desktop shell (electron/preload.cjs →
 * window.pos). Every call has a browser fallback, so the same UI also runs
 * under plain `vite` in a browser during development — there, the session
 * lives in localStorage instead of the OS-encrypted file, and printing falls
 * back to the browser's own print dialog, and the durable store (SQLite in
 * the desktop app) is kept in localStorage with the same rules.
 */
import { receiptPageSize } from './paper.js'

const bridge = typeof window !== 'undefined' ? window.pos : undefined

const SESSION_KEY = 'pos_dev_session'
const PREFS_KEY = 'pos_dev_prefs'

function readLocal(key, fallback) {
  try {
    const raw = localStorage.getItem(key)
    return raw ? JSON.parse(raw) : fallback
  } catch {
    return fallback
  }
}

function writeLocal(key, value) {
  try {
    if (value === null) localStorage.removeItem(key)
    else localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Storage blocked — the session just won't survive a reload.
  }
}

export const isDesktop = Boolean(bridge)

// ---- Browser stand-in for electron/store.js (same semantics) ---------------
const OUTBOX_KEY = 'pos_dev_outbox'
const kvKey = (scope, key) => `pos_dev_kv:${scope}:${key}`

const browserStore = {
  get: async (scope, key) => readLocal(kvKey(scope, key), null),
  set: async (scope, key, value) => (writeLocal(kvKey(scope, key), value ?? null), true),
  delete: async (scope, key) => (writeLocal(kvKey(scope, key), null), true),
}

const browserOutbox = {
  add: async (scope, entry) => {
    const rows = readLocal(OUTBOX_KEY, [])
    const existing = rows.find((r) => r.client_uuid === entry.client_uuid)
    if (existing) {
      if (existing.scope !== scope) throw new Error('That transaction belongs to another branch or login.')
      return existing
    }
    const at = new Date().toISOString()
    const saved = {
      id: (rows.at(-1)?.id ?? 0) + 1,
      scope,
      client_uuid: entry.client_uuid,
      kind: entry.kind,
      session_ref: entry.session_ref ?? null,
      depends_on: entry.depends_on ?? null,
      payload: entry.payload ?? null,
      meta: entry.meta ?? null,
      status: 'pending',
      attempts: 0,
      last_error: null,
      response: null,
      recorded_at: entry.recorded_at ?? at,
      next_attempt_at: null,
      synced_at: null,
      created_at: at,
      updated_at: at,
    }
    writeLocal(OUTBOX_KEY, [...rows, saved])
    return saved
  },
  list: async (scope) => readLocal(OUTBOX_KEY, []).filter((r) => r.scope === scope),
  update: async (scope, id, patch) => {
    const rows = readLocal(OUTBOX_KEY, [])
    const index = rows.findIndex((r) => r.id === id && r.scope === scope)
    if (index < 0) return null
    if (rows[index].status === 'synced' && patch.status && patch.status !== 'synced') return rows[index]
    rows[index] = { ...rows[index], ...patch, updated_at: new Date().toISOString() }
    writeLocal(OUTBOX_KEY, rows)
    return rows[index]
  },
  waiting: async () => {
    const out = {}
    for (const r of readLocal(OUTBOX_KEY, [])) {
      if (!['pending', 'rejected', 'blocked'].includes(r.status)) continue
      out[r.scope] ??= { pending: 0, rejected: 0, blocked: 0 }
      out[r.scope][r.status] += 1
    }
    return out
  },
}

function browserDeviceId() {
  const prefs = readLocal(PREFS_KEY, {})
  if (prefs.deviceId) return prefs.deviceId
  const deviceId = globalThis.crypto?.randomUUID?.() ?? `dev-${Date.now()}`
  writeLocal(PREFS_KEY, { ...prefs, deviceId })
  return deviceId
}

export const platform = {
  session: {
    get: async () => (bridge ? bridge.session.get() : readLocal(SESSION_KEY, null)),
    set: async (value) => (bridge ? bridge.session.set(value) : writeLocal(SESSION_KEY, value)),
    clear: async () => (bridge ? bridge.session.clear() : writeLocal(SESSION_KEY, null)),
  },

  prefs: {
    get: async () => (bridge ? bridge.prefs.get() : readLocal(PREFS_KEY, {})),
    set: async (patch) => {
      if (bridge) return bridge.prefs.set(patch)
      const next = { ...readLocal(PREFS_KEY, {}), ...patch }
      writeLocal(PREFS_KEY, next)
      return next
    },
  },

  /** The durable local store: (scope, key) → value. */
  store: bridge?.store ?? browserStore,

  /** Transactions waiting to reach the server (see lib/outbox.js). */
  outbox: bridge?.outbox ?? browserOutbox,

  /** This computer's till id — its counter on the server. */
  deviceId: async () => (bridge ? bridge.deviceId() : browserDeviceId()),

  printers: async () => (bridge ? bridge.printers() : []),

  /** How wide a printer (null = the default) really prints, from its driver; null when unknown. */
  printerGeometry: async (name) => (bridge?.printerGeometry ? bridge.printerGeometry(name ?? null).catch(() => null) : null),

  /**
   * Prints the newest receipt copy (PrintableReceipt; print CSS shows only
   * it) on a page exactly as long as the receipt — measured here, once its
   * logo has decoded.
   */
  print: async () => {
    const copies = document.querySelectorAll('.print-root')
    const copy = copies[copies.length - 1]
    if (copy) await Promise.all([...copy.querySelectorAll('img')].map((img) => img.decode?.().catch(() => null)))
    if (!bridge) {
      window.print()
      return { success: true }
    }
    // Never send the printer a page with no receipt on it (it prints a blank strip).
    if (!copy) return { success: false, error: 'no receipt on screen to print — open it again' }
    return bridge.print(receiptPageSize(Number(copy.dataset.pageWidth) || Number(copy.dataset.printWidth) || 72, copy.getBoundingClientRect().height))
  },

  appInfo: async () => (bridge ? bridge.appInfo() : { version: 'dev', isPackaged: false }),
}
