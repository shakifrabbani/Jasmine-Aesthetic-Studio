import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { posApi } from '../api/posApi'
import { NETWORK_EVENT } from '../api/client'
import { platform } from '../lib/platform'
import { branchScope } from '../lib/scope'
import { KIND, createSyncRunner, syncOnce, syncStatus } from '../lib/outbox'
import { useSession } from './SessionContext'
import { SyncContext } from './SyncContext'

const PROBE_MS = 10_000 // offline: how often to look for the server
const SYNC_MS = 20_000 // online with a queue: how often to retry
const SESSION_MAP = 'sessionMap'

/** A refusal the cashier sees, shaped like an axios error so apiErrorMessage() reads it. */
const refusal = (row) => Object.assign(new Error(row.last_error?.message ?? 'Refused'), { response: { status: row.last_error?.status ?? 422, data: { message: row.last_error?.message, errors: row.last_error?.errors } } })

/**
 * Connection + outbox for the signed-in branch. Every money transaction is
 * `submit`ted: written to the till's durable store first, then sent. While
 * the server answers, the caller gets the server's reply as before; when it
 * doesn't, the transaction stays queued (the caller shows a provisional
 * receipt) and is sent — once — when the connection is back.
 */
export function SyncProvider({ children }) {
  const { branch, revalidate } = useSession()
  const scope = branchScope(branch?.uuid)
  const [deviceId, setDeviceId] = useState(null)
  const [rows, setRows] = useState([])
  const [connection, setConnection] = useState(() => (typeof navigator !== 'undefined' && navigator.onLine === false ? 'offline' : 'online'))
  const [syncing, setSyncing] = useState(false)
  const [lastStop, setLastStop] = useState(null)
  const [syncedVersion, setSyncedVersion] = useState(0)
  const sessions = useRef({})
  const deviceRef = useRef(null)

  useEffect(() => {
    platform.deviceId().then((id) => {
      deviceRef.current = id
      setDeviceId(id)
    })
    platform.store.get(scope, SESSION_MAP).then((saved) => {
      sessions.current = { ...(saved ?? {}), ...sessions.current }
    })
  }, [scope])

  const refreshRows = useCallback(async () => setRows(await platform.outbox.list(scope)), [scope])

  const rememberSession = useCallback(
    (ref, serverUuid) => {
      if (!ref || !serverUuid || sessions.current[ref] === serverUuid) return
      sessions.current = { ...sessions.current, [ref]: serverUuid }
      platform.store.set(scope, SESSION_MAP, sessions.current)
    },
    [scope],
  )

  /** One outbox row → its API call. The server de-duplicates on client_uuid. */
  const send = useCallback(async (row, { sessionUuid }) => {
    const p = row.payload ?? {}
    const device_id = deviceRef.current ?? (await platform.deviceId())
    // Rung up while offline: the till's time, and (cash, no coupon) the prices it charged.
    const asOffline = Boolean(row.meta?.offline && row.meta?.offlineEligible)

    switch (row.kind) {
      case KIND.open:
        return posApi.openCounter({ ...p, device_id, client_uuid: row.client_uuid, opened_at: row.recorded_at })
      case KIND.checkout:
        return posApi.checkout({
          ...p,
          ...(asOffline ? { offline_recorded_at: row.recorded_at, service_prices: row.meta.chargedPrices } : {}),
          cash_session_uuid: sessionUuid ?? undefined,
          idempotency_key: row.client_uuid,
        })
      case KIND.collect: {
        const { invoice_uuid, ...body } = p
        return posApi.collect(invoice_uuid, { ...body, ...(asOffline ? { offline_recorded_at: row.recorded_at } : {}), cash_session_uuid: sessionUuid ?? undefined, client_uuid: row.client_uuid })
      }
      case KIND.movement:
        return posApi.cashMovement(sessionUuid, { ...p, device_id, client_uuid: row.client_uuid, occurred_at: row.recorded_at })
      case KIND.close:
        return posApi.closeCounter(sessionUuid, { ...p, device_id, client_uuid: row.client_uuid, closed_at: row.recorded_at })
      default:
        throw Object.assign(new Error(`Unknown transaction ${row.kind}`), { response: { status: 400, data: { message: `Unknown transaction ${row.kind}` } } })
    }
  }, [])

  const runner = useMemo(
    () =>
      createSyncRunner(async () => {
        setSyncing(true)
        try {
          const result = await syncOnce({
            list: () => platform.outbox.list(scope),
            update: (id, patch) => platform.outbox.update(scope, id, patch),
            send,
            resolveSession: (ref) => sessions.current[ref] ?? null,
          })
          setLastStop(result.stoppedBy)
          if (result.stoppedBy === 'offline') setConnection('offline')
          if (result.sent > 0) setSyncedVersion((v) => v + 1)
          return result
        } finally {
          setSyncing(false)
          await refreshRows()
        }
      }),
    [scope, send, refreshRows],
  )

  const syncNow = useCallback(() => runner.run(), [runner])

  const submit = useCallback(
    async (entry, { waitMs = 20_000 } = {}) => {
      const offlineNow = connection === 'offline'
      const row = await platform.outbox.add(scope, {
        ...entry,
        recorded_at: entry.recorded_at ?? new Date().toISOString(),
        meta: { ...(entry.meta ?? {}), interactive: !offlineNow, offline: offlineNow },
      })
      // The same transaction submitted again: answer from what is already known.
      if (row.status === 'synced') return { status: 'synced', row, response: row.response }
      if (row.status === 'dismissed' || row.status === 'rejected' || row.status === 'blocked') throw refusal(row)

      if (!offlineNow) {
        let timer
        await Promise.race([runner.run(), new Promise((resolve) => (timer = setTimeout(resolve, waitMs)))])
        clearTimeout(timer)
      } else {
        await refreshRows()
      }

      const now = (await platform.outbox.list(scope)).find((r) => r.id === row.id) ?? row
      if (now.status === 'synced') return { status: 'synced', row: now, response: now.response }
      if (now.status !== 'pending') throw refusal(now)

      // Not through: it will go with the next sync, as an offline transaction.
      if (!now.meta?.offline || now.meta?.interactive) await platform.outbox.update(scope, now.id, { meta: { ...now.meta, interactive: false, offline: true } })
      await refreshRows()
      return { status: 'queued', row: now }
    },
    [connection, scope, runner, refreshRows],
  )

  const retry = useCallback(
    async (row) => {
      await platform.outbox.update(scope, row.id, { status: 'pending', next_attempt_at: null })
      await refreshRows()
      runner.run()
    },
    [scope, refreshRows, runner],
  )

  const markReconciled = useCallback(
    async (row) => {
      await platform.outbox.update(scope, row.id, { status: 'dismissed', meta: { ...row.meta, reconciledAt: new Date().toISOString() } })
      await refreshRows()
    },
    [scope, refreshRows],
  )

  // ---- Connection --------------------------------------------------------------
  useEffect(() => {
    const onNetwork = (event) => setConnection(event.detail?.reachable ? 'online' : 'offline')
    const onOffline = () => setConnection('offline')
    const onOnline = () => posApi.ping().catch(() => null)
    window.addEventListener(NETWORK_EVENT, onNetwork)
    window.addEventListener('offline', onOffline)
    window.addEventListener('online', onOnline)
    return () => {
      window.removeEventListener(NETWORK_EVENT, onNetwork)
      window.removeEventListener('offline', onOffline)
      window.removeEventListener('online', onOnline)
    }
  }, [])

  // Offline: look for the server. Back online: re-confirm the login, then sync.
  const wasOffline = useRef(false)
  useEffect(() => {
    if (connection === 'offline') {
      wasOffline.current = true
      const id = setInterval(() => posApi.ping().catch(() => null), PROBE_MS)
      return () => clearInterval(id)
    }
    if (wasOffline.current) {
      wasOffline.current = false
      revalidate?.()
    }
    runner.run()
    return undefined
  }, [connection, runner, revalidate])

  // Online with a queue (e.g. waiting out a back-off): keep at it.
  const pendingCount = rows.filter((r) => r.status === 'pending').length
  useEffect(() => {
    if (connection !== 'online' || pendingCount === 0) return undefined
    const id = setInterval(() => runner.run(), SYNC_MS)
    return () => clearInterval(id)
  }, [connection, pendingCount, runner])

  useEffect(() => {
    let cancelled = false
    platform.outbox.list(scope).then((list) => !cancelled && setRows(list))
    return () => {
      cancelled = true
    }
  }, [scope])

  const status = useMemo(() => syncStatus({ connection, syncing, lastStop, rows }), [connection, syncing, lastStop, rows])

  const value = useMemo(
    () => ({ scope, deviceId, connection, status, rows, syncedVersion, submit, syncNow, retry, markReconciled, rememberSession, refreshRows }),
    [scope, deviceId, connection, status, rows, syncedVersion, submit, syncNow, retry, markReconciled, rememberSession, refreshRows],
  )

  return <SyncContext.Provider value={value}>{children}</SyncContext.Provider>
}
