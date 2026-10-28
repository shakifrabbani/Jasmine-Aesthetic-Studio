import { apiClient } from '@/services/api/client'
import { ENDPOINTS } from '@/services/api/endpoints'
import { toFormData } from '@/utils/toFormData'
import { downloadBlob } from '@/utils/downloadBlob'

const E = ENDPOINTS.PAYROLL

export const payrollApi = {
  // ── Pay terms (per staff member) ───────────────────────────────────────────
  salaryProfile: async (staffUuid) => {
    const { data } = await apiClient.get(ENDPOINTS.STAFF.salaryProfile(staffUuid))
    return data.data
  },

  saveSalaryProfile: async (staffUuid, values) => {
    const { data } = await apiClient.post(ENDPOINTS.STAFF.salaryProfile(staffUuid), values)
    return data.data
  },

  // ── Payrolls ───────────────────────────────────────────────────────────────
  list: async (params = {}) => {
    const { data } = await apiClient.get(E.LIST, { params })
    return data
  },

  show: async (uuid) => {
    const { data } = await apiClient.get(E.show(uuid))
    return data.data
  },

  preview: async (params) => {
    const { data } = await apiClient.get(E.PREVIEW, { params })
    return data.data
  },

  generate: async (values) => {
    const { data } = await apiClient.post(E.LIST, values)
    return data.data
  },

  /** recalculate | submit | return-to-draft | approve — no body. */
  act: async (uuid, action) => {
    const { data } = await apiClient.post(E.action(uuid, action))
    return data.data
  },

  void: async (uuid, reason) => {
    const { data } = await apiClient.post(E.action(uuid, 'void'), { reason })
    return data.data
  },

  // ── Payments ───────────────────────────────────────────────────────────────
  pay: async (uuid, values) => {
    const { data } = await apiClient.post(E.payments(uuid), toFormData(values))
    return data.data
  },

  reversePayment: async (paymentUuid, reason) => {
    const { data } = await apiClient.post(E.reversePayment(paymentUuid), { reason })
    return data.data
  },

  // ── Advances ───────────────────────────────────────────────────────────────
  listAdvances: async (params = {}) => {
    const { data } = await apiClient.get(E.ADVANCES, { params })
    return data
  },

  issueAdvance: async (values) => {
    const { data } = await apiClient.post(E.ADVANCES, values)
    return data.data
  },

  cancelAdvance: async (uuid, reason) => {
    const { data } = await apiClient.post(E.cancelAdvance(uuid), { reason })
    return data.data
  },

  // ── Bonuses & deductions ───────────────────────────────────────────────────
  listAdjustments: async (params = {}) => {
    const { data } = await apiClient.get(E.ADJUSTMENTS, { params })
    return data
  },

  createAdjustment: async (values) => {
    const { data } = await apiClient.post(E.ADJUSTMENTS, values)
    return data.data
  },

  deleteAdjustment: async (uuid) => {
    const { data } = await apiClient.delete(E.adjustment(uuid))
    return data
  },

  // ── Reports ────────────────────────────────────────────────────────────────
  report: async (params = {}) => {
    const { data } = await apiClient.get(E.REPORT, { params })
    return data.data
  },

  exportReport: async (params, format) => {
    const response = await apiClient.get(E.REPORT_EXPORT, { params: { ...params, format }, responseType: 'blob' })
    downloadBlob(response.data, `payroll-report-${params.from ?? 'current'}.${format}`)
  },
}
