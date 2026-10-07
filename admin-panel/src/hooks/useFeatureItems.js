import { useMutation, useQuery, useQueryClient, keepPreviousData } from '@tanstack/react-query'
import { featureItemsApi } from '@/services/api/featureItems'

export const featureItemKeys = {
  all: ['feature-items'],
  list: (params) => [...featureItemKeys.all, 'list', params],
}

export function useFeatureItemsList(params) {
  return useQuery({
    queryKey: featureItemKeys.list(params),
    queryFn: () => featureItemsApi.list(params),
    placeholderData: keepPreviousData,
  })
}

export function useTrashedFeatureItems(params) {
  return useQuery({
    queryKey: [...featureItemKeys.all, 'trashed', params],
    queryFn: () => featureItemsApi.trashed(params),
    placeholderData: keepPreviousData,
  })
}

function useInvalidateFeatureItems() {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: featureItemKeys.all })
}

export function useCreateFeatureItem() {
  const invalidate = useInvalidateFeatureItems()
  return useMutation({ mutationFn: featureItemsApi.create, onSuccess: invalidate })
}

export function useUpdateFeatureItem() {
  const invalidate = useInvalidateFeatureItems()
  return useMutation({
    mutationFn: ({ uuid, values }) => featureItemsApi.update(uuid, values),
    onSuccess: invalidate,
  })
}

export function useDeleteFeatureItem() {
  const invalidate = useInvalidateFeatureItems()
  return useMutation({ mutationFn: featureItemsApi.destroy, onSuccess: invalidate })
}

export function useRestoreFeatureItem() {
  const invalidate = useInvalidateFeatureItems()
  return useMutation({ mutationFn: featureItemsApi.restore, onSuccess: invalidate })
}

export function useActivateFeatureItem() {
  const invalidate = useInvalidateFeatureItems()
  return useMutation({ mutationFn: featureItemsApi.activate, onSuccess: invalidate })
}

export function useDeactivateFeatureItem() {
  const invalidate = useInvalidateFeatureItems()
  return useMutation({ mutationFn: featureItemsApi.deactivate, onSuccess: invalidate })
}

export function useReorderFeatureItems() {
  const invalidate = useInvalidateFeatureItems()
  return useMutation({ mutationFn: featureItemsApi.reorder, onSuccess: invalidate })
}
