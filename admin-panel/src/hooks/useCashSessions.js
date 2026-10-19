import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { cashSessionsApi } from '@/services/api/cashSessions'
import { invalidateMoneyQueries } from '@/utils/moneyQueries'

export const cashSessionKeys = {
  all: ['cash-sessions'],
  list: (params) => [...cashSessionKeys.all, 'list', params],
  detail: (uuid) => [...cashSessionKeys.all, 'detail', uuid],
  collections: (params) => [...cashSessionKeys.all, 'collections', params],
}

export function useCashSessionsList(params, options = {}) {
  return useQuery({ queryKey: cashSessionKeys.list(params), queryFn: () => cashSessionsApi.list(params), placeholderData: keepPreviousData, ...options })
}

export function useCashSession(uuid) {
  return useQuery({ queryKey: cashSessionKeys.detail(uuid), queryFn: () => cashSessionsApi.show(uuid), enabled: Boolean(uuid) })
}

export function useCashCollections(params) {
  return useQuery({ queryKey: cashSessionKeys.collections(params), queryFn: () => cashSessionsApi.collections(params), enabled: Boolean(params.from && params.to), placeholderData: keepPreviousData })
}

export function useReopenCashSession() {
  const queryClient = useQueryClient()
  return useMutation({ mutationFn: cashSessionsApi.reopen, onSuccess: () => invalidateMoneyQueries(queryClient) })
}
