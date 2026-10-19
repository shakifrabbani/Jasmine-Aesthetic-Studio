import { useCallback, useEffect, useMemo, useState } from 'react'
import { posApi } from '../api/posApi'
import { DEALS_CATEGORY } from '../lib/catalog'
import { platform } from '../lib/platform'
import { branchScope } from '../lib/scope'
import { CatalogContext } from './CatalogContext'
import { useSession } from './SessionContext'
import { useSync } from './SyncContext'

/**
 * This branch's menu (the salon menu at the branch's prices, minus anything it
 * hides, plus its own items), the admin's menu categories and the branch's
 * active team, fetched once per signed-in session and shared by every screen
 * — switching screens never refetches them. `reload()` picks up menu changes
 * made in the admin panel (Settings screen).
 *
 * Each successful load is kept in the till's local store; with no connection
 * the till sells from that copy (`cachedAt` says how old it is). An offline
 * sale is charged at those prices and the server keeps it as charged,
 * flagging any price that has changed since for an admin to review.
 */
export function CatalogProvider({ children }) {
  const [state, setState] = useState({ services: [], categories: [], staff: [], isLoading: true, error: null, cachedAt: null })
  const [version, setVersion] = useState(0)
  const { branch } = useSession()
  const branchUuid = branch?.uuid

  useEffect(() => {
    let cancelled = false
    setState((prev) => ({ ...prev, isLoading: true, error: null }))

    // Categories only order and picture the tiles — without them the till
    // still sells (see menuCategories), so their failure isn't the menu's.
    const scope = branchScope(branchUuid)
    Promise.all([posApi.services(branchUuid), posApi.categories().catch(() => []), posApi.staff()])
      .then(([services, categories, staff]) => {
        // The salon's menu is women's services; any male-tagged rows left
        // over in the catalogue are never offered at the till.
        const visible = (services ?? []).filter((service) => service.gender !== 'male')
        const loaded = { services: visible, categories: categories ?? [], staff: staff ?? [] }
        platform.store.set(scope, 'catalog', { ...loaded, at: new Date().toISOString() })
        if (!cancelled) setState({ ...loaded, isLoading: false, error: null, cachedAt: null })
      })
      .catch(async (error) => {
        // No connection: the last copy this till loaded, if any.
        const cached = !error?.response || error.response.status >= 500 ? await platform.store.get(scope, 'catalog') : null
        if (cancelled) return
        if (cached?.services?.length) setState({ services: cached.services, categories: cached.categories ?? [], staff: cached.staff ?? [], isLoading: false, error: null, cachedAt: cached.at })
        else setState((prev) => ({ ...prev, isLoading: false, error }))
      })

    return () => {
      cancelled = true
    }
  }, [version, branchUuid])

  const reload = useCallback(() => setVersion((v) => v + 1), [])

  // Back online after selling from the saved copy: fetch the live menu.
  const { connection } = useSync()
  const fromCache = Boolean(state.cachedAt)
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (connection === 'online' && fromCache) reload()
  }, [connection, fromCache, reload])

  const value = useMemo(
    () => ({
      services: state.services.filter((service) => service.category !== DEALS_CATEGORY),
      deals: state.services.filter((service) => service.category === DEALS_CATEGORY),
      categories: state.categories,
      staff: state.staff,
      isLoading: state.isLoading,
      error: state.error,
      cachedAt: state.cachedAt,
      reload,
    }),
    [state, reload],
  )

  return <CatalogContext.Provider value={value}>{children}</CatalogContext.Provider>
}
