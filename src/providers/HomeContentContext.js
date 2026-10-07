import { createContext, useContext } from 'react'

export const HomeContentContext = createContext(null)

/**
 * @example const { data, isLoading, error } = useHomeContent()
 * `data` is the `/public/home` payload (or null until it resolves) — each
 * section reads its own slice (`data?.hero_slides`, `data?.services`, ...).
 */
export function useHomeContent() {
  const context = useContext(HomeContentContext)
  if (!context) {
    throw new Error('useHomeContent must be used within a HomeContentProvider')
  }
  return context
}
