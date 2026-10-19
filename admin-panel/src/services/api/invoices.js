import { apiClient } from '@/services/api/client'
import { ENDPOINTS } from '@/services/api/endpoints'
import { downloadBlob } from '@/utils/downloadBlob'

export const invoicesApi = {
  list: async (params = {}) => {
    const { data } = await apiClient.get(ENDPOINTS.INVOICES.LIST, { params })
    return data
  },

  trashed: async (params = {}) => {
    const { data } = await apiClient.get(ENDPOINTS.INVOICES.TRASHED, { params })
    return data
  },

  show: async (uuid) => {
    const { data } = await apiClient.get(ENDPOINTS.INVOICES.show(uuid))
    return data.data
  },

  create: async (values) => {
    const { data } = await apiClient.post(ENDPOINTS.INVOICES.LIST, values)
    return data.data
  },

  update: async (uuid, values) => {
    const { data } = await apiClient.put(ENDPOINTS.INVOICES.update(uuid), values)
    return data.data
  },

  destroy: async (uuid) => {
    const { data } = await apiClient.delete(ENDPOINTS.INVOICES.destroy(uuid))
    return data
  },

  restore: async (uuid) => {
    const { data } = await apiClient.post(ENDPOINTS.INVOICES.restore(uuid))
    return data.data
  },

  /** Reverse a bill: refunds its payments and keeps it on record as void. */
  // `cashSessionUuid`: the counter whose drawer pays its cash back (optional).
  void: async ({ uuid, reason, cashSessionUuid }) => {
    const { data } = await apiClient.post(ENDPOINTS.INVOICES.void(uuid), { reason, cash_session_uuid: cashSessionUuid || undefined })
    return data.data
  },

  send: async (uuid) => {
    const { data } = await apiClient.post(ENDPOINTS.INVOICES.send(uuid))
    return data.data
  },

  // Auth is a Bearer header, not a cookie — a plain <a href> to this URL
  // wouldn't authenticate, so fetch as a blob and trigger the download
  // ourselves, same as customersApi.exportCsv.
  downloadPdf: async (uuid, invoiceNumber) => {
    const response = await apiClient.get(ENDPOINTS.INVOICES.pdf(uuid), { responseType: 'blob' })
    downloadBlob(response.data, `invoice-${invoiceNumber}.pdf`)
  },

  // Opens the PDF in a new tab so the browser's native viewer/print dialog
  // handles "Print" — same auth-header constraint as downloadPdf, so this
  // has to fetch-then-open a blob: URL rather than window.open()-ing the
  // API URL directly.
  printPdf: async (uuid) => {
    const response = await apiClient.get(ENDPOINTS.INVOICES.pdf(uuid), { responseType: 'blob' })
    const url = URL.createObjectURL(response.data)
    window.open(url, '_blank')
    setTimeout(() => URL.revokeObjectURL(url), 60000)
  },

  payments: async (uuid) => {
    const { data } = await apiClient.get(ENDPOINTS.INVOICES.payments(uuid))
    return data.data
  },

  exportCsv: async (params = {}) => {
    const response = await apiClient.get(ENDPOINTS.INVOICES.EXPORT, { params, responseType: 'blob' })
    downloadBlob(response.data, `invoices-${new Date().toISOString().slice(0, 10)}.csv`)
  },
}
