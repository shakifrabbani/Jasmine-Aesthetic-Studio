import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { posApi } from '../api/posApi'
import { platform } from '../lib/platform'
import { KIND } from '../lib/outbox'
import { drawerFigures, fromServerSession, reconcileCounter, sessionTransactions } from '../lib/register'
import { RegisterContext } from './RegisterContext'
import { useSync } from './SyncContext'

const KEY = 'register'
const uuid = () => globalThis.crypto.randomUUID()

/**
 * The counter's cash register on the till. Day Open, cash in/out and
 * Counter Close all go through the outbox (lib/outbox.js) like a sale, so
 * they work offline and reach the server exactly once. The till's own
 * record of the open session is kept in the local store, so a restart —
 * online or not — carries on in the same session.
 */
export function RegisterProvider({ children }) {
  const { scope, deviceId, connection, rows, submit, rememberSession, syncedVersion } = useSync()
  const [state, setState] = useState({ loaded: false, available: true, counter: null, session: null, closedElsewhere: false })
  const [lastClose, setLastClose] = useState(null)
  const sessionRef = useRef(null)
  useEffect(() => {
    sessionRef.current = state.session
  }, [state.session])

  const persist = useCallback((next) => platform.store.set(scope, KEY, { available: next.available, counter: next.counter, session: next.session }), [scope])

  // ---- The saved record, then the server's ------------------------------------
  useEffect(() => {
    let cancelled = false
    platform.store.get(scope, KEY).then((saved) => {
      if (!cancelled) setState({ loaded: true, available: saved?.available ?? true, counter: saved?.counter ?? null, session: saved?.session ?? null, closedElsewhere: false })
    })
    return () => {
      cancelled = true
    }
  }, [scope])

  // Every change is written to the local store.
  useEffect(() => {
    if (state.loaded) persist(state)
  }, [state, persist])

  // The server's id of the open session, for the sync engine.
  useEffect(() => {
    if (state.session?.server_uuid) rememberSession(state.session.client_uuid, state.session.server_uuid)
  }, [state.session, rememberSession])

  const refresh = useCallback(async () => {
    if (!deviceId) return
    try {
      const data = await posApi.counter(deviceId)
      // Reconciled against the session as it is NOW (not when the request left).
      setState((prev) => {
        const { session, closedElsewhere } = reconcileCounter(prev.session, data.session)
        return { ...prev, loaded: true, available: true, counter: data.counter, session, closedElsewhere: closedElsewhere || (prev.closedElsewhere && !session) }
      })
    } catch (error) {
      // A server without counters (older backend): the till sells as before.
      if (error?.response?.status === 404) setState((prev) => ({ ...prev, available: false }))
      // No connection: carry on with the saved record.
    }
  }, [deviceId])

  // Online again, or the till just synced: the server's figures (state is set when the reply comes).
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (state.loaded && connection === 'online') refresh()
  }, [state.loaded, connection, syncedVersion, refresh])

  // The till's own Day Open reached the server (or was refused).
  const openRow = state.session && !state.session.server_uuid ? rows.find((r) => r.kind === KIND.open && r.client_uuid === state.session.client_uuid) : null
  useEffect(() => {
    if (openRow?.status !== 'synced' || !openRow.response?.uuid) return
    // Taking in the server's acknowledgement (an external system) — once per Day Open.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setState((prev) =>
      prev.session?.client_uuid === openRow.client_uuid && !prev.session.server_uuid
        ? { ...prev, session: { ...fromServerSession(openRow.response, prev.session), client_uuid: prev.session.client_uuid } }
        : prev,
    )
  }, [openRow])

  // ---- Actions -----------------------------------------------------------------
  const openCounter = useCallback(
    async ({ openingCash, note }) => {
      const client_uuid = uuid()
      const local = { client_uuid, server_uuid: null, status: 'open', opened_at: new Date().toISOString(), opening_cash: Number(openingCash), opening_note: note || null, counter_name: state.counter?.name ?? null, figures: null, figures_at: null }
      // Saved before it is sent: the till is open from this moment, online or not.
      const next = { ...state, session: local, closedElsewhere: false }
      await persist(next)
      setState(next)
      try {
        const result = await submit({ client_uuid, kind: KIND.open, session_ref: client_uuid, payload: { opening_cash: Number(openingCash), note: note || undefined }, meta: { label: 'Day Open' } })
        if (result.status === 'synced') {
          setState((prev) => (prev.session?.client_uuid === client_uuid ? { ...prev, session: { ...fromServerSession(result.response, local), client_uuid } } : prev))
        }
      } catch (error) {
        // Refused (e.g. the counter is already open on the server): not open here either.
        setState((prev) => (prev.session?.client_uuid === client_uuid ? { ...prev, session: null } : prev))
        refresh()
        throw error
      }
    },
    [state, persist, submit, refresh],
  )

  const transactionFields = useCallback(() => {
    const ref = sessionRef.current?.client_uuid ?? null
    return { session_ref: ref, depends_on: ref }
  }, [])

  const recordMovement = useCallback(
    ({ type, amount, reason, expenseCategory }) => {
      if (!sessionRef.current) throw new Error('Open the counter first.')
      return submit({
        client_uuid: uuid(),
        kind: KIND.movement,
        ...transactionFields(),
        payload: { type, amount: Number(amount), reason, expense_category: expenseCategory || undefined },
        meta: { label: reason },
      })
    },
    [submit, transactionFields],
  )

  const drawer = useMemo(() => (state.session ? drawerFigures(state.session, rows) : null), [state.session, rows])

  const closeCounter = useCallback(
    async ({ counted, note }) => {
      const session = sessionRef.current
      if (!session) throw new Error('The counter is not open.')
      const figures = drawerFigures(session, rows)
      const result = await submit({
        client_uuid: uuid(),
        kind: KIND.close,
        ...transactionFields(),
        payload: { counted_cash: Number(counted), note: note || undefined, transactions: sessionTransactions(rows, session.client_uuid), till_expected_cash: figures.expected },
        meta: { label: 'Counter Close' },
      })
      // Closed on this till either way; the server's answer (or the sync) makes it final.
      const next = { ...state, session: null, closedElsewhere: false }
      await persist(next)
      setState(next)
      const summary = { session, figures, counted: Number(counted), note, at: new Date().toISOString(), result: result.status, server: result.response ?? null }
      setLastClose(summary)
      return summary
    },
    [state, rows, submit, transactionFields, persist],
  )

  const value = useMemo(
    () => ({
      loaded: state.loaded,
      available: state.available,
      counter: state.counter,
      session: state.session,
      drawer,
      needsDayOpen: state.loaded && state.available && !state.session,
      notice:
        openRow && ['rejected', 'blocked', 'dismissed'].includes(openRow.status)
          ? `The server refused this counter's Day Open: ${openRow.last_error?.message ?? 'see Sync status'}`
          : state.closedElsewhere
            ? 'This counter was closed from the admin panel. Do a Day Open to carry on.'
            : null,
      lastClose,
      refresh,
      openCounter,
      recordMovement,
      closeCounter,
      transactionFields,
      dismissLastClose: () => setLastClose(null),
    }),
    [state, drawer, openRow, lastClose, refresh, openCounter, recordMovement, closeCounter, transactionFields],
  )

  return <RegisterContext.Provider value={value}>{children}</RegisterContext.Provider>
}
