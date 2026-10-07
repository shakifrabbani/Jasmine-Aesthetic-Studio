import { Navigate, Outlet } from 'react-router-dom'
import { useRole } from '@/hooks/useRole'
import { ROUTES } from '@/constants/routes'

/**
 * Renders its nested routes only for the given roles; anyone else lands on
 * the dashboard. The API enforces the same rules — this just keeps a Branch
 * Admin from opening a page whose every request would be refused.
 */
export function RoleRoute({ allow }) {
  const { role } = useRole()

  return allow.includes(role) ? <Outlet /> : <Navigate to={ROUTES.DASHBOARD} replace />
}
