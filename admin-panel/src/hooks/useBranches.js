import { useMutation, useQuery, useQueryClient, keepPreviousData } from '@tanstack/react-query'
import { useDispatch, useSelector } from 'react-redux'
import { useNavigate } from 'react-router-dom'
import { selectBranch } from '@/features/branch/branchSlice'
import { ROUTES } from '@/constants/routes'
import { branchesApi } from '@/services/api/branches'
import { useRole } from '@/hooks/useRole'

export const branchKeys = {
  all: ['branches'],
  list: (params) => [...branchKeys.all, 'list', params],
  options: () => [...branchKeys.all, 'options'],
  overview: () => [...branchKeys.all, 'overview'],
  detail: (uuid) => [...branchKeys.all, 'detail', uuid],
}

export function useBranchesList(params) {
  return useQuery({
    queryKey: branchKeys.list(params),
    queryFn: () => branchesApi.list(params),
    placeholderData: keepPreviousData,
  })
}

// The branch list is the Super Admin's (a Branch Admin only ever has their own).
export function useBranchOptions() {
  const { isSuperAdmin } = useRole()
  return useQuery({
    queryKey: branchKeys.options(),
    queryFn: branchesApi.options,
    staleTime: 5 * 60 * 1000,
    enabled: isSuperAdmin,
  })
}

/** One branch in full — the Super Admin's view of a branch's details page. */
export function useBranchDetail(uuid) {
  return useQuery({ queryKey: branchKeys.detail(uuid), queryFn: () => branchesApi.show(uuid), enabled: Boolean(uuid) })
}

export function useBranchOverview() {
  const { isSuperAdmin } = useRole()
  return useQuery({ queryKey: branchKeys.overview(), queryFn: branchesApi.overview, enabled: isSuperAdmin })
}

/**
 * Everything a page needs to know about the current branch focus. A Branch
 * Admin is always focused on their own branch (`isLocked`); for the Super
 * Admin it follows the topbar switcher:
 *
 * - `isAllBranches` — the switcher is on "All branches";
 * - `selectedBranch` — the focused branch (null for all);
 * - `showBranchColumn` — lists should label each row with its branch (only
 *   useful when looking across several branches);
 * - `needsBranchField` — create forms must ask which branch the new record
 *   belongs to (the backend refuses to guess once there's more than one).
 */
export function useBranchFocus() {
  const selectedBranchUuid = useSelector((state) => state.branch.selectedBranchUuid)
  const { isBranchAdmin, ownBranch } = useRole()
  const { data: options = [], isLoading } = useBranchOptions()

  if (isBranchAdmin) {
    return {
      branches: ownBranch ? [ownBranch] : [],
      isLoading: false,
      isLocked: true,
      selectedBranchUuid: ownBranch?.uuid ?? null,
      selectedBranch: ownBranch,
      isAllBranches: false,
      hasMultipleBranches: false,
      showBranchColumn: false,
      needsBranchField: false,
      branchSelectOptions: ownBranch ? [{ value: ownBranch.uuid, label: `${ownBranch.name} (${ownBranch.code})` }] : [],
    }
  }

  const branches = options

  const selectedBranch = branches.find((branch) => branch.uuid === selectedBranchUuid) ?? null
  const isAllBranches = !selectedBranch
  const hasMultipleBranches = branches.length > 1

  return {
    branches,
    isLoading,
    isLocked: false,
    selectedBranchUuid: selectedBranch?.uuid ?? null,
    selectedBranch,
    isAllBranches,
    hasMultipleBranches,
    showBranchColumn: isAllBranches && hasMultipleBranches,
    needsBranchField: isAllBranches && hasMultipleBranches,
    branchSelectOptions: branches.map((branch) => ({
      value: branch.uuid,
      label: branch.status === 'active' ? `${branch.name} (${branch.code})` : `${branch.name} (${branch.code}) — inactive`,
    })),
  }
}

/**
 * Super Admin: "open" a branch — point the switcher at it, drop every cached
 * branch-scoped query, and (optionally) land on its dashboard, so the whole
 * panel shows that one branch's data.
 */
export function useOpenBranch() {
  const dispatch = useDispatch()
  const queryClient = useQueryClient()
  const navigate = useNavigate()

  return (uuid, { goToDashboard = true } = {}) => {
    dispatch(selectBranch(uuid))
    queryClient.invalidateQueries({ predicate: (query) => query.queryKey[0] !== 'branches' })
    if (goToDashboard) navigate(ROUTES.DASHBOARD)
  }
}

function useInvalidateBranches() {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: branchKeys.all })
}

export function useCreateBranch() {
  const invalidate = useInvalidateBranches()
  return useMutation({ mutationFn: branchesApi.create, onSuccess: invalidate })
}

export function useUpdateBranch() {
  const invalidate = useInvalidateBranches()
  return useMutation({
    mutationFn: ({ uuid, values }) => branchesApi.update(uuid, values),
    onSuccess: invalidate,
  })
}

export function useSetBranchStatus() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ uuid, status }) => branchesApi.setStatus(uuid, status),
    // Deactivating signs that branch's admins out — the accounts list changes too.
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: branchKeys.all })
      queryClient.invalidateQueries({ queryKey: ['users'] })
    },
  })
}

export function useDeleteBranch() {
  const invalidate = useInvalidateBranches()
  return useMutation({ mutationFn: branchesApi.destroy, onSuccess: invalidate })
}

/**
 * For create forms with a <BranchField>: returns a function that keeps the
 * form's branch_uuid only when the field was actually shown, otherwise strips
 * it (the X-Branch header, or the single branch, implies it server-side).
 */
export function useBranchPayload() {
  const { needsBranchField } = useBranchFocus()

  return (values) => {
    if (needsBranchField) return values
    const { branch_uuid: _ignored, ...rest } = values
    return rest
  }
}
