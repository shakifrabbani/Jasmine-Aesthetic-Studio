import { useLocation } from 'react-router-dom'
import { ROUTES } from '@/constants/routes'

/** Shared by MainLayout (overlay positioning) and Header (transparentOnTop). */
export function useIsHomeRoute() {
  const { pathname } = useLocation()
  return pathname === ROUTES.HOME
}
