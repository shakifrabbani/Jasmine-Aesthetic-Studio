import { Navigate, Outlet } from 'react-router-dom'
import { useSelector } from 'react-redux'
import { LoadingState } from '@/components/ui/LoadingState'
import { ROUTES } from '@/constants/routes'

/** Inverse of ProtectedRoute — keeps an authenticated user off /login etc. */
export function GuestRoute() {
  const { isAuthenticated, isBootstrapping } = useSelector((state) => state.auth)

  if (isBootstrapping) {
    return <LoadingState fullPage message="Restoring your session…" />
  }

  if (isAuthenticated) {
    return <Navigate to={ROUTES.DASHBOARD} replace />
  }

  return <Outlet />
}
