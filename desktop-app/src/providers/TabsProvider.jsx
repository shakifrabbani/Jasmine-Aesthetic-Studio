import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { platform } from '../lib/platform'
import { branchScope, loginScope } from '../lib/scope'
import { KIND } from '../lib/outbox'
import { addTab, canAddTab, closeTab, finishBill, fitToLimit, overLimit, restoreTabs, selectTab, updateCart } from '../lib/tabs'
import { Spinner } from '../components/ui/Feedback'
import { useSession } from './SessionContext'
import { TabsContext } from './TabsContext'

const KEY = 'tabs'
const SAVE_DELAY_MS = 250

/**
 * The cashier's billing tabs (lib/tabs.js), saved to the till's local store
 * as they change — so a restart, a crash or a power cut brings every open
 * bill back. Only the active tab's bill is on screen; the others are kept
 * as data. The allowance is applied as the state is read and changed, so
 * an admin lowering it takes effect at once — without dropping a bill.
 *
 * Typing is saved a moment after it stops; a bill being charged, and a tab
 * being opened, closed or switched to, is saved at once. On restore, any
 * bill whose charge is already in the outbox is emptied — so even if the
 * till stopped before its tab was saved, a charged bill never reappears.
 */
export function TabsProvider({ children }) {
  const { branch, user, tabLimit } = useSession()
  const scope = loginScope(branch?.uuid, user?.uuid)
  const [raw, setState] = useState(null)
  const state = useMemo(() => (raw ? fitToLimit(raw, tabLimit) : null), [raw, tabLimit])
  const pending = useRef(null)
  const timer = useRef(null)
  // Bumped by a change that must be saved at once; the save effect compares it.
  const [urgentSeq, setUrgentSeq] = useState(0)
  const savedSeq = useRef(0)

  useEffect(() => {
    let cancelled = false
    Promise.all([platform.store.get(scope, KEY), platform.outbox.list(branchScope(branch?.uuid)).catch(() => [])]).then(([saved, rows]) => {
      const charged = (rows ?? []).filter((r) => r.kind === KIND.checkout && (r.status === 'pending' || r.status === 'synced')).map((r) => r.client_uuid)
      if (!cancelled) setState(restoreTabs(saved, tabLimit, charged))
    })
    return () => {
      cancelled = true
    }
    // The allowance is applied when the state is read (above); loading must not rerun on it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scope])

  const flush = useCallback(() => {
    clearTimeout(timer.current)
    if (pending.current) {
      platform.store.set(scope, KEY, pending.current)
      pending.current = null
    }
  }, [scope])

  useEffect(() => {
    if (!state) return
    pending.current = state
    clearTimeout(timer.current)
    if (urgentSeq !== savedSeq.current) {
      savedSeq.current = urgentSeq
      flush()
    } else {
      timer.current = setTimeout(flush, SAVE_DELAY_MS)
    }
  }, [state, urgentSeq, flush])

  useEffect(() => {
    window.addEventListener('beforeunload', flush)
    return () => {
      window.removeEventListener('beforeunload', flush)
      flush()
    }
  }, [flush])

  const fit = useCallback((change) => setState((s) => change(fitToLimit(s, tabLimit))), [tabLimit])
  // Saved at once (not after the typing pause).
  const now = useCallback(
    (change) => {
      fit(change)
      setUrgentSeq((n) => n + 1)
    },
    [fit],
  )
  const add = useCallback(() => now((s) => addTab(s, tabLimit)), [now, tabLimit])
  const select = useCallback((id) => now((s) => selectTab(s, id)), [now])
  const close = useCallback((id) => now((s) => closeTab(s, id)), [now])
  const update = useCallback((id, updater) => fit((s) => updateCart(s, id, updater)), [fit])
  const finish = useCallback((id) => now((s) => finishBill(s, id, tabLimit)), [now, tabLimit])

  const value = useMemo(
    () =>
      state && {
        tabs: state.tabs,
        activeId: state.activeId,
        active: state.tabs.find((t) => t.id === state.activeId) ?? state.tabs[0],
        limit: tabLimit,
        canAdd: canAddTab(state, tabLimit),
        overLimit: overLimit(state, tabLimit),
        add,
        select,
        close,
        update,
        finish,
      },
    [state, tabLimit, add, select, close, update, finish],
  )

  if (!value) return <Spinner label="Opening your bills…" />
  return <TabsContext.Provider value={value}>{children}</TabsContext.Provider>
}
