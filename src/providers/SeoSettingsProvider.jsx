import { useFetch } from '@/hooks/useFetch'
import { publicApi } from '@/services/api/public'
import { SeoSettingsContext } from './SeoSettingsContext'

/** Fetches global SEO defaults (site title, OG image) once at app root — every page's <Seo> reads from it. */
export function SeoSettingsProvider({ children }) {
  const state = useFetch(() => publicApi.seo(), [])

  return <SeoSettingsContext.Provider value={state}>{children}</SeoSettingsContext.Provider>
}
