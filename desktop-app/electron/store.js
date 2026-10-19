import { DatabaseSync } from 'node:sqlite'

/*
 * The till's durable local store — one SQLite file in the app's userData
 * folder (node:sqlite, built into Electron's Node; no native module).
 *
 * - kv:     the till's working state (billing tabs, the counter session, the
 *           cached menu/team/pending bills), one row per (scope, key).
 * - outbox: every money transaction the till takes (Day Open, sales, bill
 *           collections, cash in/out, Counter Close), written here BEFORE it
 *           is sent, so a crash, power cut or lost connection can never lose
 *           one. Rows are only ever marked (pending → synced / rejected …),
 *           never deleted while unsynced.
 *
 * A scope is "<api origin>|<branch uuid>|<login uuid>": a till only ever
 * reads, and the sync engine only ever sends, the rows of the scope that is
 * signed in — another branch's or login's rows are never touched.
 *
 * Values (customer names, phones, amounts) are encrypted at rest with the OS
 * key store (safeStorage) — `seal`/`open` — when it is available.
 */
export const OUTBOX_STATUSES = ['pending', 'synced', 'rejected', 'blocked', 'dismissed']

export function createStore(file, { seal = (s) => s, open = (s) => s } = {}) {
  const db = new DatabaseSync(file)
  // WAL + FULL: a committed row survives a power cut.
  db.exec('PRAGMA journal_mode = WAL; PRAGMA synchronous = FULL; PRAGMA busy_timeout = 5000;')
  db.exec(`
    CREATE TABLE IF NOT EXISTS kv (
      scope TEXT NOT NULL,
      key TEXT NOT NULL,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      PRIMARY KEY (scope, key)
    );
    CREATE TABLE IF NOT EXISTS outbox (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      scope TEXT NOT NULL,
      client_uuid TEXT NOT NULL UNIQUE,
      kind TEXT NOT NULL,
      session_ref TEXT,
      depends_on TEXT,
      payload TEXT NOT NULL,
      meta TEXT,
      status TEXT NOT NULL DEFAULT 'pending',
      attempts INTEGER NOT NULL DEFAULT 0,
      last_error TEXT,
      response TEXT,
      recorded_at TEXT NOT NULL,
      next_attempt_at TEXT,
      synced_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS outbox_scope_status ON outbox (scope, status, id);
  `)

  const now = () => new Date().toISOString()
  const pack = (value) => seal(JSON.stringify(value ?? null))
  const unpack = (text) => {
    if (text === null || text === undefined) return null
    try {
      return JSON.parse(open(text))
    } catch {
      return null
    }
  }
  const row = (r) =>
    r && {
      id: r.id,
      scope: r.scope,
      client_uuid: r.client_uuid,
      kind: r.kind,
      session_ref: r.session_ref,
      depends_on: r.depends_on,
      payload: unpack(r.payload),
      meta: unpack(r.meta),
      status: r.status,
      attempts: r.attempts,
      last_error: unpack(r.last_error),
      response: unpack(r.response),
      recorded_at: r.recorded_at,
      next_attempt_at: r.next_attempt_at,
      synced_at: r.synced_at,
      created_at: r.created_at,
      updated_at: r.updated_at,
    }

  const q = {
    kvGet: db.prepare('SELECT value FROM kv WHERE scope = ? AND key = ?'),
    kvSet: db.prepare('INSERT INTO kv (scope, key, value, updated_at) VALUES (?, ?, ?, ?) ON CONFLICT (scope, key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at'),
    kvDelete: db.prepare('DELETE FROM kv WHERE scope = ? AND key = ?'),
    add: db.prepare(`INSERT OR IGNORE INTO outbox (scope, client_uuid, kind, session_ref, depends_on, payload, meta, status, recorded_at, created_at, updated_at)
                     VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?, ?)`),
    byUuid: db.prepare('SELECT * FROM outbox WHERE client_uuid = ?'),
    byId: db.prepare('SELECT * FROM outbox WHERE id = ? AND scope = ?'),
    list: db.prepare('SELECT * FROM outbox WHERE scope = ? ORDER BY id'),
    pendingByScope: db.prepare("SELECT scope, status, COUNT(*) AS n FROM outbox WHERE status IN ('pending', 'rejected', 'blocked') GROUP BY scope, status"),
    prune: db.prepare("DELETE FROM outbox WHERE status = 'synced' AND synced_at < ?"),
  }

  return {
    kvGet(scope, key) {
      const r = q.kvGet.get(String(scope), String(key))
      return r ? unpack(r.value) : null
    },
    kvSet(scope, key, value) {
      q.kvSet.run(String(scope), String(key), pack(value), now())
      return true
    },
    kvDelete(scope, key) {
      q.kvDelete.run(String(scope), String(key))
      return true
    },

    /**
     * Adds a transaction (idempotent by client_uuid: adding the same one twice
     * returns the row already there — in any scope, so a uuid can never be
     * re-used across branches either).
     */
    outboxAdd(scope, entry) {
      if (!entry?.client_uuid || !entry?.kind) throw new Error('An outbox entry needs a client_uuid and a kind.')
      const at = now()
      q.add.run(
        String(scope),
        entry.client_uuid,
        entry.kind,
        entry.session_ref ?? null,
        entry.depends_on ?? null,
        pack(entry.payload),
        pack(entry.meta ?? null),
        entry.recorded_at ?? at,
        at,
        at,
      )
      const saved = row(q.byUuid.get(entry.client_uuid))
      if (saved.scope !== String(scope)) throw new Error('That transaction belongs to another branch or login.')
      return saved
    },

    outboxList(scope) {
      return q.list.all(String(scope)).map(row)
    },

    /** Marks one row (status, attempts, last_error, response, next_attempt_at, synced_at). */
    outboxUpdate(scope, id, patch = {}) {
      const current = q.byId.get(Number(id), String(scope))
      if (!current) return null
      if (patch.status && !OUTBOX_STATUSES.includes(patch.status)) throw new Error(`Unknown outbox status ${patch.status}`)
      // A synced row is final: nothing may move it back.
      if (current.status === 'synced' && patch.status && patch.status !== 'synced') return row(current)

      const sets = []
      const values = []
      const put = (column, value) => {
        sets.push(`${column} = ?`)
        values.push(value)
      }
      if ('status' in patch) put('status', patch.status)
      if ('attempts' in patch) put('attempts', Number(patch.attempts) || 0)
      if ('last_error' in patch) put('last_error', patch.last_error == null ? null : pack(patch.last_error))
      if ('response' in patch) put('response', patch.response == null ? null : pack(patch.response))
      if ('meta' in patch) put('meta', pack(patch.meta))
      if ('next_attempt_at' in patch) put('next_attempt_at', patch.next_attempt_at ?? null)
      if ('synced_at' in patch) put('synced_at', patch.synced_at ?? null)
      put('updated_at', now())
      db.prepare(`UPDATE outbox SET ${sets.join(', ')} WHERE id = ? AND scope = ?`).run(...values, Number(id), String(scope))
      return row(q.byId.get(Number(id), String(scope)))
    },

    /** What is waiting, per scope — for the sign-in screen ("3 sales still to sync"). */
    outboxWaiting() {
      const out = {}
      for (const r of q.pendingByScope.all()) {
        out[r.scope] ??= { pending: 0, rejected: 0, blocked: 0 }
        out[r.scope][r.status] = r.n
      }
      return out
    },

    /** Forget synced rows older than `days` (they are on the server). Unsynced rows are never pruned. */
    prune(days = 45) {
      return q.prune.run(new Date(Date.now() - days * 86400000).toISOString()).changes
    },

    close() {
      if (db.isOpen) db.close()
    },
  }
}
