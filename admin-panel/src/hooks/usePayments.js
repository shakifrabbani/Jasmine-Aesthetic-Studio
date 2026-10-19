import { useMutation, useQuery, useQueryClient, keepPreviousData } from '@tanstack/react-query'
import { paymentsApi } from '@/services/api/payments'
import { invalidateMoneyQueries } from '@/utils/moneyQueries'

export const paymentKeys = {
  all: ['payments'],
  list: (params) => [...paymentKeys.all, 'list', params],
}

export function usePaymentsList(params) {
  return useQuery({
    queryKey: paymentKeys.list(params),
    queryFn: () => paymentsApi.list(params),
    placeholderData: keepPreviousData,
  })
}

function useInvalidatePayments() {
  const queryClient = useQueryClient()
  // Recording/refunding a payment also changes the parent invoice's
  // paid_amount/payment_status, its appointment's paid flag, and every
  // dashboard's and report's takings.
  return () => invalidateMoneyQueries(queryClient)
}

export function useRecordPayment() {
  const invalidate = useInvalidatePayments()
  return useMutation({ mutationFn: paymentsApi.record, onSuccess: invalidate })
}

export function useRefundPayment() {
  const invalidate = useInvalidatePayments()
  return useMutation({ mutationFn: ({ uuid, cashSessionUuid }) => paymentsApi.refund(uuid, cashSessionUuid), onSuccess: invalidate })
}
