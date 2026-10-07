import { useMutation, useQuery, useQueryClient, keepPreviousData } from '@tanstack/react-query'
import { servicesApi } from '@/services/api/services'

export const serviceKeys = {
  all: ['services'],
  list: (params) => [...serviceKeys.all, 'list', params],
  trashed: (params) => [...serviceKeys.all, 'trashed', params],
  categories: () => [...serviceKeys.all, 'categories'],
}

export function useServicesList(params) {
  return useQuery({
    queryKey: serviceKeys.list(params),
    queryFn: () => servicesApi.list(params),
    // Keeps the current page's rows on screen while the next page loads,
    // instead of flashing a skeleton on every pagination/filter click.
    placeholderData: keepPreviousData,
  })
}

export function useTrashedServices(params) {
  return useQuery({
    queryKey: serviceKeys.trashed(params),
    queryFn: () => servicesApi.trashed(params),
    placeholderData: keepPreviousData,
  })
}

export function useServiceCategories() {
  return useQuery({ queryKey: serviceKeys.categories(), queryFn: servicesApi.categories })
}

function useInvalidateServices() {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: serviceKeys.all })
}

export function useCreateService() {
  const invalidate = useInvalidateServices()
  return useMutation({
    mutationFn: servicesApi.create,
    onSuccess: invalidate,
  })
}

export function useUpdateService() {
  const invalidate = useInvalidateServices()
  return useMutation({
    mutationFn: ({ uuid, values }) => servicesApi.update(uuid, values),
    onSuccess: invalidate,
  })
}

export function useUpdateBranchSettings() {
  const invalidate = useInvalidateServices()
  return useMutation({ mutationFn: ({ uuid, values }) => servicesApi.updateBranchSettings(uuid, values), onSuccess: invalidate })
}

export function useResetBranchSettings() {
  const invalidate = useInvalidateServices()
  return useMutation({ mutationFn: servicesApi.resetBranchSettings, onSuccess: invalidate })
}

export function useDeleteService() {
  const invalidate = useInvalidateServices()
  return useMutation({
    mutationFn: servicesApi.destroy,
    onSuccess: invalidate,
  })
}

export function useRestoreService() {
  const invalidate = useInvalidateServices()
  return useMutation({
    mutationFn: servicesApi.restore,
    onSuccess: invalidate,
  })
}

export function useBulkDeleteServices() {
  const invalidate = useInvalidateServices()
  return useMutation({
    mutationFn: servicesApi.bulkDelete,
    onSuccess: invalidate,
  })
}

export function useBulkUpdateStatus() {
  const invalidate = useInvalidateServices()
  return useMutation({
    mutationFn: ({ uuids, status }) => servicesApi.bulkUpdateStatus(uuids, status),
    onSuccess: invalidate,
  })
}
