import { useMutation, useQuery, useQueryClient, keepPreviousData } from '@tanstack/react-query'
import { customersApi, reviewsApi } from '@/services/api/customers'

export const customerKeys = {
  all: ['customers'],
  list: (params) => [...customerKeys.all, 'list', params],
  reviews: (uuid) => [...customerKeys.all, uuid, 'reviews'],
}

export function useCustomersList(params) {
  return useQuery({
    queryKey: customerKeys.list(params),
    queryFn: () => customersApi.list(params),
    placeholderData: keepPreviousData,
  })
}

export function useCustomerDetail(uuid) {
  return useQuery({
    queryKey: [...customerKeys.all, uuid, 'detail'],
    queryFn: () => customersApi.show(uuid),
    enabled: Boolean(uuid),
  })
}

function useInvalidateCustomers() {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: customerKeys.all })
}

export function useCreateCustomer() {
  const invalidate = useInvalidateCustomers()
  return useMutation({ mutationFn: customersApi.create, onSuccess: invalidate })
}

export function useUpdateCustomer() {
  const invalidate = useInvalidateCustomers()
  return useMutation({
    mutationFn: ({ uuid, values }) => customersApi.update(uuid, values),
    onSuccess: invalidate,
  })
}

export function useDeleteCustomer() {
  const invalidate = useInvalidateCustomers()
  return useMutation({ mutationFn: customersApi.destroy, onSuccess: invalidate })
}

export function useAdjustRewardPoints(uuid) {
  const invalidate = useInvalidateCustomers()
  return useMutation({
    mutationFn: ({ points, reason }) => customersApi.adjustRewardPoints(uuid, points, reason),
    onSuccess: invalidate,
  })
}

export function useCustomerReviews(uuid, enabled) {
  return useQuery({
    queryKey: customerKeys.reviews(uuid),
    queryFn: () => customersApi.reviews(uuid),
    enabled: Boolean(uuid) && enabled,
  })
}

export function useUpdateReviewStatus(customerUuid) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ reviewUuid, status }) => reviewsApi.updateStatus(reviewUuid, status),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: customerKeys.reviews(customerUuid) }),
  })
}

export function useDeleteReview(customerUuid) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (reviewUuid) => reviewsApi.destroy(reviewUuid),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: customerKeys.reviews(customerUuid) }),
  })
}

export function useExportCustomersCsv() {
  return useMutation({ mutationFn: (params) => customersApi.exportCsv(params) })
}
