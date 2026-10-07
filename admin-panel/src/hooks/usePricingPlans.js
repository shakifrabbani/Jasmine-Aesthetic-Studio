import { useMutation, useQuery, useQueryClient, keepPreviousData } from '@tanstack/react-query'
import { pricingPlansApi } from '@/services/api/pricingPlans'

export const pricingPlanKeys = {
  all: ['pricing-plans'],
  list: (params) => [...pricingPlanKeys.all, 'list', params],
  trashed: (params) => [...pricingPlanKeys.all, 'trashed', params],
}

export function usePricingPlansList(params) {
  return useQuery({
    queryKey: pricingPlanKeys.list(params),
    queryFn: () => pricingPlansApi.list(params),
    placeholderData: keepPreviousData,
  })
}

export function useTrashedPricingPlans(params) {
  return useQuery({
    queryKey: pricingPlanKeys.trashed(params),
    queryFn: () => pricingPlansApi.trashed(params),
    placeholderData: keepPreviousData,
  })
}

function useInvalidatePricingPlans() {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: pricingPlanKeys.all })
}

export function useCreatePricingPlan() {
  const invalidate = useInvalidatePricingPlans()
  return useMutation({ mutationFn: pricingPlansApi.create, onSuccess: invalidate })
}

export function useUpdatePricingPlan() {
  const invalidate = useInvalidatePricingPlans()
  return useMutation({
    mutationFn: ({ uuid, values }) => pricingPlansApi.update(uuid, values),
    onSuccess: invalidate,
  })
}

export function useDeletePricingPlan() {
  const invalidate = useInvalidatePricingPlans()
  return useMutation({ mutationFn: pricingPlansApi.destroy, onSuccess: invalidate })
}

export function useRestorePricingPlan() {
  const invalidate = useInvalidatePricingPlans()
  return useMutation({ mutationFn: pricingPlansApi.restore, onSuccess: invalidate })
}

export function useDuplicatePricingPlan() {
  const invalidate = useInvalidatePricingPlans()
  return useMutation({ mutationFn: pricingPlansApi.duplicate, onSuccess: invalidate })
}

export function useReorderPricingPlans() {
  const invalidate = useInvalidatePricingPlans()
  return useMutation({ mutationFn: pricingPlansApi.reorder, onSuccess: invalidate })
}

export function useBulkDeletePricingPlans() {
  const invalidate = useInvalidatePricingPlans()
  return useMutation({ mutationFn: pricingPlansApi.bulkDelete, onSuccess: invalidate })
}

export function useBulkUpdatePricingPlanStatus() {
  const invalidate = useInvalidatePricingPlans()
  return useMutation({
    mutationFn: ({ uuids, status }) => pricingPlansApi.bulkUpdateStatus(uuids, status),
    onSuccess: invalidate,
  })
}
