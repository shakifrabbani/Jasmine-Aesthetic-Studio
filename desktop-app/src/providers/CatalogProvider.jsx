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
 * hides, plus its own items), its products (price + what is left on the
 * shelf), the admin's menu categories and the branch's active team, fetched
 * once per signed-in session and shared by every screen
 * — switching screens never refetches them. `reload()` picks up menu changes
 * made in the admin panel (Settings screen).
 *
 * Each successful load is kept in the till's local store; with no connection
 * the till sells from that copy (`cachedAt` says how old it is). An offline
 * sale is charged at those prices and the server keeps it as charged,
 * flagging any price that has changed since for an admin to review.
 */
export function CatalogProvider({ children }) {
  const [state, setState] = useState({ services: [], categories: [], products: [], staff: [], isLoading: true, error: null, cachedAt: null })
  const [version, setVersion] = useState(0)
  const { branch } = useSession()
  const branchUuid = branch?.uuid

  useEffect(() => {
    let cancelled = false
    setState((prev) => ({ ...prev, isLoading: true, error: null }))

    // Categories only order and picture the tiles — without them the till
    // still sells (see menuCategories), so their failure isn't the menu's.
    const scope = branchScope(branchUuid)
    // Products likewise: a branch with none (or a failed fetch) still sells its menu.
    Promise.all([posApi.services(branchUuid), posApi.categories().catch(() => []), posApi.products().catch(() => []), posApi.staff()])
      .then(([services, categories, products, staff]) => {
        // The salon's menu is women's services; any male-tagged rows left
        // over in the catalogue are never offered at the till.
        const visible = (services ?? []).filter((service) => service.gender !== 'male')
        const loaded = { services: visible, categories: categories ?? [], products: products ?? [], staff: staff ?? [] }
        platform.store.set(scope, 'catalog', { ...loaded, at: new Date().toISOString() })
        if (!cancelled) setState({ ...loaded, isLoading: false, error: null, cachedAt: null })
      })
      .catch(async (error) => {
        // No connection: the last copy this till loaded, if any.
        const cached = !error?.response || error.response.status >= 500 ? await platform.store.get(scope, 'catalog') : null
        if (cancelled) return
        if (cached?.services?.length) setState({ services: cached.services, categories: cached.categories ?? [], products: cached.products ?? [], staff: cached.staff ?? [], isLoading: false, error: null, cachedAt: cached.at })
        else setState((prev) => ({ ...prev, isLoading: false, error }))
      })

    return () => {
      cancelled = true
    }
  }, [version, branchUuid])

  const reload = useCallback(() => setVersion((v) => v + 1), [])

  // Units sold leave the saved shelf count at once (the server's count is the
  // truth and comes back with the next reload), so the till never offers
  // stock it has just sold — whether the sale went through or is queued offline.
  const takeStock = useCallback((sold) => {
    const taken = new Map(sold.map(({ uuid, quantity }) => [uuid, quantity]))
    setState((prev) => ({
      ...prev,
      products: prev.products.map((p) => (p.track_stock && taken.has(p.uuid) ? { ...p, stock_quantity: (p.stock_quantity ?? 0) - taken.get(p.uuid) } : p)),
    }))
  }, [])

  // Stock or a price changed under us (another till sold the last one, an
  // admin repriced it): fetch just the products again, without blanking the menu.
  const refreshProducts = useCallback(async () => {
    try {
      const products = await posApi.products()
      setState((prev) => ({ ...prev, products: products ?? [] }))
    } catch {
      // Offline or the server is busy: keep what the till has.
    }
  }, [])

  // The saved copy follows the products (a sale, a refresh), so a restart or
  // an offline stretch starts from the right shelf counts.
  useEffect(() => {
    if (state.isLoading) return
    const scope = branchScope(branchUuid)
    platform.store.get(scope, 'catalog').then((saved) => saved && platform.store.set(scope, 'catalog', { ...saved, products: state.products }))
  }, [state.products, state.isLoading, branchUuid])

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
      products: state.products,
      takeStock,
      refreshProducts,
      staff: state.staff,
      isLoading: state.isLoading,
      error: state.error,
      cachedAt: state.cachedAt,
      reload,
    }),
    [state, reload, takeStock, refreshProducts],
  )

  return <CatalogContext.Provider value={value}>{children}</CatalogContext.Provider>
}
