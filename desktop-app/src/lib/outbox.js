/**
 * The till's outbox — every money transaction (Day Open, sale, bill
 * collection, cash in/out, Counter Close) is written to the durable store
 * first and only then sent. The server is idempotent on each one's
 * client_uuid, so a row sent twice (the reply was lost, the app restarted
 * mid-send) is recorded exactly once; a row is marked synced only once the
 * server has acknowledged it.
 *
 * Rows are sent oldest first. What stops the run, and what doesn't:
 *  - no connection / signed out: stop; the row stays pending, untouched.
 *  - server trouble (5xx, 429): stop; the row waits a growing back-off.
 *  - refused (4xx): the server looked at it and said no. The row is kept,
 *    marked "rejected" for an admin to reconcile, and the run carries on —
 *    except for rows that depend on it (a Day Open's sales), which are
 *    marked "blocked" with it. Nothing is ever deleted or rewritten.
 */
export const KIND = {
  open: 'open_session',
  checkout: 'checkout',
  collect: 'collect',
  movement: 'movement',
  close: 'close_session',
}

/** What a failed send means for the row. */
export function classifyFailure(error) {
  const status = error?.response?.status
  if (!error?.response) return 'offline'
  if (status === 401 || status === 419) return 'auth'
  if (status === 408 || status === 425 || status === 429 || status >= 500) return 'retry'
  return 'rejected'
}

/** 2 s, 4 s, 8 s … capped at 5 minutes. */
export const backoffMs = (attempts) => Math.min(5 * 60_000, 2000 * 2 ** Math.max(0, Math.min(attempts - 1, 10)))

/** The server's reason, kept with a refused row. */
export function failureDetail(error) {
  const data = error?.response?.data
  const firstFieldError = data?.errors ? Object.values(data.errors)[0]?.[0] : null
  return {
    status: error?.response?.status ?? null,
    message: firstFieldError ?? data?.message ?? error?.message ?? 'Unknown error',
    errors: data?.errors ?? null,
  }
}

/**
 * One pass over a scope's outbox.
 *
 * @param {{
 *   list: () => Promise<object[]>,
 *   update: (id: number, patch: object) => Promise<object>,
 *   send: (row: object, ctx: {sessionUuid: string|null}) => Promise<any>,
 *   resolveSession?: (ref: string) => string|null,
 *   now?: () => number,
 * }} deps
 * @returns {Promise<{sent: number, rejected: number, stoppedBy: null|'offline'|'auth'|'retry'|'waiting', error: object|null}>}
 */
export async function syncOnce({ list, update, send, resolveSession = () => null, now = () => Date.now() }) {
  const rows = await list()
  const byUuid = new Map(rows.map((r) => [r.client_uuid, r]))
  // Day Opens the server has acknowledged: their session's server uuid.
  const sessions = new Map(rows.filter((r) => r.kind === KIND.open && r.status === 'synced' && r.response?.uuid).map((r) => [r.client_uuid, r.response.uuid]))
  const result = { sent: 0, rejected: 0, stoppedBy: null, error: null }

  for (const row of rows) {
    if (row.status !== 'pending') continue

    if (row.next_attempt_at && new Date(row.next_attempt_at).getTime() > now()) {
      result.stoppedBy = 'waiting'
      break
    }

    const dependency = row.depends_on ? byUuid.get(row.depends_on) : null
    if (dependency && ['rejected', 'blocked', 'dismissed'].includes(dependency.status)) {
      const blocked = await update(row.id, {
        status: 'blocked',
        last_error: { status: null, message: `Waiting on ${describe(dependency)}, which the server refused — an admin has to reconcile both.` },
      })
      byUuid.set(row.client_uuid, blocked ?? { ...row, status: 'blocked' })
      result.rejected += 1
      continue
    }

    let sessionUuid = null
    if (row.kind !== KIND.open && row.session_ref) {
      sessionUuid = sessions.get(row.session_ref) ?? resolveSession(row.session_ref)
      if (!sessionUuid) {
        // Its Day Open hasn't been acknowledged yet (it's earlier in the queue
        // and stopped the run, or it's this till's adopted session not yet known).
        result.stoppedBy = 'waiting'
        break
      }
    }

    try {
      const response = await send(row, { sessionUuid })
      const synced = await update(row.id, { status: 'synced', response: response ?? null, synced_at: new Date(now()).toISOString(), attempts: row.attempts + 1, last_error: null, next_attempt_at: null })
      byUuid.set(row.client_uuid, synced ?? { ...row, status: 'synced', response })
      if (row.kind === KIND.open && response?.uuid) sessions.set(row.client_uuid, response.uuid)
      result.sent += 1
    } catch (error) {
      const failure = classifyFailure(error)
      const detail = failureDetail(error)

      if (failure === 'offline' || failure === 'auth') {
        // Counted, so a later refusal is never mistaken for the cashier's first try.
        await update(row.id, { attempts: row.attempts + 1, last_error: detail })
        result.stoppedBy = failure
        result.error = detail
        break
      }
      if (failure === 'retry') {
        const attempts = row.attempts + 1
        await update(row.id, { attempts, last_error: detail, next_attempt_at: new Date(now() + backoffMs(attempts)).toISOString() })
        result.stoppedBy = 'retry'
        result.error = detail
        break
      }

      // Refused. Seen by the cashier at the moment it was rung up (the bill is
      // still on their screen to correct) → dismissed; refused later, in a
      // background sync → kept for reconciliation.
      const status = row.meta?.interactive && row.attempts === 0 ? 'dismissed' : 'rejected'
      const refused = await update(row.id, { status, attempts: row.attempts + 1, last_error: detail })
      byUuid.set(row.client_uuid, refused ?? { ...row, status })
      result.rejected += status === 'rejected' ? 1 : 0
      result.error = detail
    }
  }

  return result
}

function describe(row) {
  return { [KIND.open]: 'its Day Open', [KIND.checkout]: 'a sale', [KIND.collect]: 'a bill payment', [KIND.movement]: 'a cash movement', [KIND.close]: 'a Counter Close' }[row.kind] ?? 'another transaction'
}

/**
 * One sync at a time. `run()` resolves with the result of a pass that STARTED
 * after the call — so a row added just before `run()` is always included.
 */
export function createSyncRunner(pass) {
  let current = null
  let queued = null

  const start = () => {
    current = Promise.resolve()
      .then(pass)
      .finally(() => {
        current = null
      })
    return current
  }

  return {
    run() {
      if (!current) return start()
      // A pass is in flight: chain exactly one more after it.
      queued ??= current.catch(() => null).then(() => {
        queued = null
        return start()
      })
      return queued
    },
    get running() {
      return current !== null
    },
  }
}

/**
 * The till's sync state, for the status pill: offline / syncing / sync
 * failed / pending sync / online — and whether anything needs an admin.
 */
export function syncStatus({ connection, syncing, lastStop, rows }) {
  const pending = rows.filter((r) => r.status === 'pending').length
  const needsReconciliation = rows.filter((r) => r.status === 'rejected' || r.status === 'blocked').length
  let state
  if (connection === 'offline') state = 'offline'
  else if (syncing) state = 'syncing'
  else if (pending > 0 && lastStop === 'retry') state = 'failed'
  else if (pending > 0) state = 'pending'
  else state = 'online'
  return { state, pending, needsReconciliation }
}
