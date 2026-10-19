import { useMutation, useQuery, useQueryClient, keepPreviousData } from '@tanstack/react-query'
import { couponsApi } from '@/services/api/coupons'

export const couponKeys = {
  all: ['coupons'],
  list: (params) => [...couponKeys.all, 'list', params],
  trashed: (params) => [...couponKeys.all, 'trashed', params],
  redemptions: (uuid, params) => [...couponKeys.all, 'redemptions', uuid, params],
}

export function useCouponsList(params) {
  return useQuery({
    queryKey: couponKeys.list(params),
    queryFn: () => couponsApi.list(params),
    placeholderData: keepPreviousData,
  })
}

export function useTrashedCoupons(params) {
  return useQuery({
    queryKey: couponKeys.trashed(params),
    queryFn: () => couponsApi.trashed(params),
    placeholderData: keepPreviousData,
  })
}

export function useCouponRedemptions(uuid, params) {
  return useQuery({
    queryKey: couponKeys.redemptions(uuid, params),
    queryFn: () => couponsApi.redemptions(uuid, params),
    enabled: Boolean(uuid),
    placeholderData: keepPreviousData,
  })
}

function useInvalidateCoupons() {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: couponKeys.all })
}

export function useCreateCoupon() {
  const invalidate = useInvalidateCoupons()
  return useMutation({ mutationFn: couponsApi.create, onSuccess: invalidate })
}

export function useUpdateCoupon() {
  const invalidate = useInvalidateCoupons()
  return useMutation({
    mutationFn: ({ uuid, values }) => couponsApi.update(uuid, values),
    onSuccess: invalidate,
  })
}

export function useDeleteCoupon() {
  const invalidate = useInvalidateCoupons()
  return useMutation({ mutationFn: couponsApi.destroy, onSuccess: invalidate })
}

export function useRestoreCoupon() {
  const invalidate = useInvalidateCoupons()
  return useMutation({ mutationFn: couponsApi.restore, onSuccess: invalidate })
}

export function useValidateCoupon() {
  return useMutation({ mutationFn: couponsApi.validateCode })
}
