import { useMutation, useQuery, useQueryClient, keepPreviousData } from '@tanstack/react-query'
import { invoicesApi } from '@/services/api/invoices'
import { invalidateMoneyQueries } from '@/utils/moneyQueries'

export const invoiceKeys = {
  all: ['invoices'],
  list: (params) => [...invoiceKeys.all, 'list', params],
  trashed: (params) => [...invoiceKeys.all, 'trashed', params],
  payments: (uuid) => [...invoiceKeys.all, uuid, 'payments'],
}

export function useInvoicesList(params, options = {}) {
  return useQuery({
    queryKey: invoiceKeys.list(params),
    refetchInterval: 30000,
    queryFn: () => invoicesApi.list(params),
    placeholderData: keepPreviousData,
    ...options,
  })
}

export function useTrashedInvoices(params, options = {}) {
  return useQuery({
    ...options,
    queryKey: invoiceKeys.trashed(params),
    queryFn: () => invoicesApi.trashed(params),
    placeholderData: keepPreviousData,
  })
}

export function useInvoiceDetail(uuid, enabled = true) {
  return useQuery({
    queryKey: [...invoiceKeys.all, uuid, 'detail'],
    queryFn: () => invoicesApi.show(uuid),
    enabled: Boolean(uuid) && enabled,
  })
}

export function useInvoicePayments(uuid, enabled = true) {
  return useQuery({
    queryKey: invoiceKeys.payments(uuid),
    queryFn: () => invoicesApi.payments(uuid),
    enabled: Boolean(uuid) && enabled,
  })
}

function useInvalidateInvoices() {
  const queryClient = useQueryClient()
  // Editing, voiding, deleting or restoring a bill also moves its payments,
  // its appointments and every sales/takings figure — not just this list.
  return () => invalidateMoneyQueries(queryClient)
}

export function useCreateInvoice() {
  const invalidate = useInvalidateInvoices()
  return useMutation({ mutationFn: invoicesApi.create, onSuccess: invalidate })
}

export function useUpdateInvoice() {
  const invalidate = useInvalidateInvoices()
  return useMutation({
    mutationFn: ({ uuid, values }) => invoicesApi.update(uuid, values),
    onSuccess: invalidate,
  })
}

export function useDeleteInvoice() {
  const invalidate = useInvalidateInvoices()
  return useMutation({ mutationFn: invoicesApi.destroy, onSuccess: invalidate })
}

export function useRestoreInvoice() {
  const invalidate = useInvalidateInvoices()
  return useMutation({ mutationFn: invoicesApi.restore, onSuccess: invalidate })
}

export function useSendInvoice() {
  const invalidate = useInvalidateInvoices()
  return useMutation({ mutationFn: invoicesApi.send, onSuccess: invalidate })
}

export function useVoidInvoice() {
  const invalidate = useInvalidateInvoices()
  return useMutation({ mutationFn: invoicesApi.void, onSuccess: invalidate })
}

export function useDownloadInvoicePdf() {
  return useMutation({ mutationFn: ({ uuid, invoiceNumber }) => invoicesApi.downloadPdf(uuid, invoiceNumber) })
}

export function usePrintInvoicePdf() {
  return useMutation({ mutationFn: (uuid) => invoicesApi.printPdf(uuid) })
}

export function useExportInvoicesCsv() {
  return useMutation({ mutationFn: (params) => invoicesApi.exportCsv(params) })
}
