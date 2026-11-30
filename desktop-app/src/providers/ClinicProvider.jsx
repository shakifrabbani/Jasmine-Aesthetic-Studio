import { useCallback, useEffect, useMemo, useState } from 'react'
import { clinicApi } from '../api/clinicApi'
import { apiErrorMessage } from '../api/client'
import { emptyBill } from '../lib/clinicBill'
import { ClinicContext } from './ClinicContext'

/**
 * The skin clinic's side of the till: its price list (treatments, packages,
 * products, loaded once and on Refresh) and the bill being built. Mounted
 * beside the studio's providers, so switching between Studio and Skin Clinic
 * keeps both bills where they were.
 */
export function ClinicProvider({ children }) {
  const [catalogue, setCatalogue] = useState({ treatments: [], categories: [], packages: [], products: [], isLoading: true, error: null })
  const [version, setVersion] = useState(0)
  const [bill, setBill] = useState(emptyBill)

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
  const updateBill = useCallback((patch) => setBill((prev) => ({ ...prev, ...(typeof patch === 'function' ? patch(prev) : patch) })), [])
  const resetBill = useCallback(() => setBill(emptyBill()), [])

  const value = useMemo(() => ({ ...catalogue, reload, bill, updateBill, resetBill }), [catalogue, reload, bill, updateBill, resetBill])

  return <ClinicContext.Provider value={value}>{children}</ClinicContext.Provider>
}
