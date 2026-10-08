import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { myBranchApi } from '@/services/api/myBranch'

const KEY = ['my-branch']

export function useMyBranch(options = {}) {
  return useQuery({ queryKey: KEY, queryFn: myBranchApi.show, ...options })
}

export function useUpdateMyBranch() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: myBranchApi.update,
    onSuccess: (branch) => queryClient.setQueryData(KEY, branch),
  })
}

/** Current POS installer version + download link. */
export function usePosApp() {
  return useQuery({ queryKey: ['pos-app'], queryFn: myBranchApi.posApp, staleTime: 10 * 60 * 1000 })
}
