import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useSelector } from 'react-redux'
import { LoadingState } from '@/components/ui/LoadingState'
import { ROUTES } from '@/constants/routes'

export function ProtectedRoute() {
  const { isAuthenticated, isBootstrapping } = useSelector((state) => state.auth)
  const location = useLocation()

  // Redirecting while the stored token is still being validated would bounce
  // a legitimately logged-in user to /login on every refresh.
  if (isBootstrapping) {
    return <LoadingState fullPage message="Restoring your session…" />
  }

  if (!isAuthenticated) {
    return <Navigate to={ROUTES.LOGIN} replace state={{ from: location.pathname }} />
  }

  return <Outlet />
}
