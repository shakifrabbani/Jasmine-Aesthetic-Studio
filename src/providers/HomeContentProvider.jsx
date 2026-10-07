import { useFetch } from '@/hooks/useFetch'
import { publicApi } from '@/services/api/public'
import { HomeContentContext } from './HomeContentContext'

/** Fetches `/public/home` once; every section under Home.jsx reads its own slice via useHomeContent(). */
export function HomeContentProvider({ children }) {
  const state = useFetch(() => publicApi.home(), [])

  return <HomeContentContext.Provider value={state}>{children}</HomeContentContext.Provider>
}
