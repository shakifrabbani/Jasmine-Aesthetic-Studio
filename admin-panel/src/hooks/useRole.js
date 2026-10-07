import { useSelector } from 'react-redux'
import { ROLES } from '@/constants/roles'

/**
 * The signed-in account's role. A Branch Admin's `ownBranch` is the one
 * branch everything they see is pinned to (the API enforces it too).
 */
export function useRole() {
  const user = useSelector((state) => state.auth.user)
  const role = user?.role ?? null

  return {
    user,
    role,
    isSuperAdmin: role === ROLES.SUPER_ADMIN,
    isBranchAdmin: role === ROLES.BRANCH_ADMIN,
    ownBranch: role === ROLES.BRANCH_ADMIN ? (user?.branch ?? null) : null,
  }
}
