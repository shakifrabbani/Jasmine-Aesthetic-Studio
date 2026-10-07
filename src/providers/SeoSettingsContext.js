import { createContext, useContext } from 'react'

export const SeoSettingsContext = createContext(null)

/**
 * @example const { data, isLoading } = useSeoSettings()
 * `data` is the `/public/seo` payload (or null until it resolves/if it
 * fails) — Seo.jsx falls back to SITE_CONFIG for anything not yet loaded.
 */
export function useSeoSettings() {
  const context = useContext(SeoSettingsContext)
  if (!context) {
    throw new Error('useSeoSettings must be used within a SeoSettingsProvider')
  }
  return context
}
