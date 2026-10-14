import { useCallback, useEffect, useMemo, useState } from 'react'
import { posApi } from '../api/posApi'
import { DEALS_CATEGORY } from '../lib/catalog'
import { CatalogContext } from './CatalogContext'
import { useSession } from './SessionContext'

/**
 * This branch's menu (the salon menu at the branch's prices, minus anything it
 * hides, plus its own items), the admin's menu categories and the branch's
 * active team, fetched once per signed-in session and shared by every screen
 * — switching screens never refetches them. `reload()` picks up menu changes
 * made in the admin panel (Settings screen).
 */
export function CatalogProvider({ children }) {
  const [state, setState] = useState({ services: [], categories: [], staff: [], isLoading: true, error: null })
  const [version, setVersion] = useState(0)
  const { branch } = useSession()
  const branchUuid = branch?.uuid

  useEffect(() => {
    let cancelled = false
    setState((prev) => ({ ...prev, isLoading: true, error: null }))

    // Categories only order and picture the tiles — without them the till
    // still sells (see menuCategories), so their failure isn't the menu's.
    Promise.all([posApi.services(branchUuid), posApi.categories().catch(() => []), posApi.staff()])
      .then(([services, categories, staff]) => {
        // The salon's menu is women's services; any male-tagged rows left
        // over in the catalogue are never offered at the till.
        const visible = (services ?? []).filter((service) => service.gender !== 'male')
        if (!cancelled) setState({ services: visible, categories: categories ?? [], staff: staff ?? [], isLoading: false, error: null })
      })
      .catch((error) => {
        if (!cancelled) setState((prev) => ({ ...prev, isLoading: false, error }))
      })

    return () => {
      cancelled = true
    }
  }, [version, branchUuid])

  const reload = useCallback(() => setVersion((v) => v + 1), [])

  const value = useMemo(
    () => ({
      services: state.services.filter((service) => service.category !== DEALS_CATEGORY),
      deals: state.services.filter((service) => service.category === DEALS_CATEGORY),
      categories: state.categories,
      staff: state.staff,
      isLoading: state.isLoading,
      error: state.error,
      reload,
    }),
    [state, reload],
  )

  return <CatalogContext.Provider value={value}>{children}</CatalogContext.Provider>
}
