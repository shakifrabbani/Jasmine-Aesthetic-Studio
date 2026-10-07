import { useMutation, useQuery, useQueryClient, keepPreviousData } from '@tanstack/react-query'
import { paymentsApi } from '@/services/api/payments'
import { invoiceKeys } from '@/hooks/useInvoices'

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
  // paid_amount/payment_status, and the finance dashboard's + kiosk
  // section's numbers.
  return () => {
    queryClient.invalidateQueries({ queryKey: paymentKeys.all })
    queryClient.invalidateQueries({ queryKey: invoiceKeys.all })
    queryClient.invalidateQueries({ queryKey: ['finance'] })
    queryClient.invalidateQueries({ queryKey: ['kiosk'] })
  }
}

export function useRecordPayment() {
  const invalidate = useInvalidatePayments()
  return useMutation({ mutationFn: paymentsApi.record, onSuccess: invalidate })
}

export function useRefundPayment() {
  const invalidate = useInvalidatePayments()
  return useMutation({ mutationFn: paymentsApi.refund, onSuccess: invalidate })
}
