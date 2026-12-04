import { useCallback, useEffect, useMemo, useState } from 'react'
import { clinicApi } from '../api/clinicApi'
import { apiErrorMessage } from '../api/client'
import {
  activeTab,
  addClinicTab,
  canAddClinicTab,
  closeClinicTab,
  fitClinicTabs,
  initialClinicTabs,
  isEmptyBill,
  openClinicBill,
  resetClinicBill,
  selectClinicTab,
  updateClinicBill,
} from '../lib/clinicTabs'
import { ClinicContext } from './ClinicContext'
import { useSession } from './SessionContext'

/**
 * The skin clinic's side of the till: its price list (treatments, packages,
 * products, loaded once and on Refresh) and the bills being built, on tabs as
 * the Studio's (lib/clinicTabs.js), up to the same allowance for this login.
 * Mounted beside the studio's providers, so switching between Studio and Skin
 * Clinic keeps every bill where it was.
 */
export function ClinicProvider({ children }) {
  const { tabLimit = 3 } = useSession() ?? {}
  const [catalogue, setCatalogue] = useState({ treatments: [], categories: [], packages: [], products: [], isLoading: true, error: null })
  const [version, setVersion] = useState(0)
  const [raw, setTabs] = useState(initialClinicTabs)
  const state = useMemo(() => fitClinicTabs(raw, tabLimit), [raw, tabLimit])

  useEffect(() => {
    let cancelled = false
    Promise.all([clinicApi.lookup('treatments'), clinicApi.lookup('categories').catch(() => []), clinicApi.lookup('packages').catch(() => []), clinicApi.lookup('products').catch(() => [])])
      .then(([treatments, categories, packages, products]) => !cancelled && setCatalogue({ treatments, categories, packages, products, isLoading: false, error: null }))
      .catch((error) => !cancelled && setCatalogue((prev) => ({ ...prev, isLoading: false, error: apiErrorMessage(error, 'The clinic price list could not be loaded.') })))
    return () => {
      cancelled = true
    }
  }, [version])

  const reload = useCallback(() => {
    setCatalogue((prev) => ({ ...prev, isLoading: true, error: null }))
    setVersion((v) => v + 1)
  }, [])

  const change = useCallback((fn) => setTabs((s) => fn(fitClinicTabs(s, tabLimit))), [tabLimit])
  const active = activeTab(state)
  const activeId = active.id
  // The active bill, as before tabs: screens read and change "the bill".
  const updateBill = useCallback((patch) => change((s) => updateClinicBill(s, s.activeId, patch)), [change])
  // `id`: the bill that was charged, even if another tab is on screen by the time it is saved.
  const resetBill = useCallback((id) => change((s) => resetClinicBill(s, typeof id === 'string' ? id : s.activeId)), [change])
  const openBill = useCallback(
    (bill) => {
      const next = openClinicBill(fitClinicTabs(raw, tabLimit), tabLimit, bill)
      if (next) setTabs(next)
      return Boolean(next)
    },
    [raw, tabLimit],
  )

  const tabs = useMemo(
    () => ({
      tabs: state.tabs,
      activeId,
      limit: tabLimit,
      canAdd: canAddClinicTab(state, tabLimit),
      overLimit: state.tabs.length > Math.max(1, tabLimit),
      openBills: state.tabs.filter((t) => !isEmptyBill(t.bill)).length,
      add: () => change((s) => addClinicTab(s, tabLimit)),
      select: (id) => change((s) => selectClinicTab(s, id)),
      close: (id) => change((s) => closeClinicTab(s, id)),
    }),
    [state, activeId, tabLimit, change],
  )

  const value = useMemo(
    () => ({ ...catalogue, reload, bill: active.bill, billId: activeId, updateBill, resetBill, openBill, tabs }),
    [catalogue, reload, active.bill, activeId, updateBill, resetBill, openBill, tabs],
  )

  return <ClinicContext.Provider value={value}>{children}</ClinicContext.Provider>
}
