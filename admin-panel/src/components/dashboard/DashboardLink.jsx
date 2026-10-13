import { Link } from 'react-router-dom'
import { useDispatch } from 'react-redux'
import { useRole } from '@/hooks/useRole'
import { selectBranch } from '@/features/branch/branchSlice'

export function DashboardLink({ allBranches = false, children, ...props }) {
  const dispatch = useDispatch()
  const { isSuperAdmin } = useRole()
  return <Link {...props} onClick={(event) => {
    if (allBranches && isSuperAdmin && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey && event.button === 0) dispatch(selectBranch(null))
  }}>{children}</Link>
}
