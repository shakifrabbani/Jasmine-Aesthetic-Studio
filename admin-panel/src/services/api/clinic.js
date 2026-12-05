import { apiClient } from '@/services/api/client'
import { toFormData } from '@/utils/toFormData'

const hasFile = (values) => Object.values(values).some((v) => v instanceof File)

/** The skin clinic's API (/clinic/*). One set of calls covers every record type. */
export const clinicApi = {
  me: async () => (await apiClient.get('/clinic/me')).data.data,
  dashboard: async (range) => (await apiClient.get('/clinic/dashboard', { params: { range } })).data.data,
  report: async (params) => (await apiClient.get('/clinic/reports', { params })).data.data,

  list: async (resource, params) => (await apiClient.get(`/clinic/${resource}`, { params })).data,
  show: async (resource, uuid) => (await apiClient.get(`/clinic/${resource}/${uuid}`)).data.data,
  lookup: async (resource, params) => (await apiClient.get(`/clinic/lookup/${resource}`, { params })).data.data,
  destroy: async (resource, uuid) => (await apiClient.delete(`/clinic/${resource}/${uuid}`)).data,
  // A hand-ordered list (e.g. certificates): its uuids, first to last.
  reorder: async (resource, uuids) => (await apiClient.post(`/clinic/${resource}/reorder`, { uuids })).data.data,

  // `config` may carry onUploadProgress, for a large upload (a gallery video).
  save: async (resource, uuid, values, config = {}) => {
    if (!hasFile(values)) {
      const { data } = uuid ? await apiClient.put(`/clinic/${resource}/${uuid}`, values) : await apiClient.post(`/clinic/${resource}`, values)
      return data.data
    }
    // PHP only reads uploads from a real POST, so an update says what it is with _method.
    const form = toFormData(values)
    if (uuid) form.append('_method', 'PUT')
    return (await apiClient.post(uuid ? `/clinic/${resource}/${uuid}` : `/clinic/${resource}`, form, { timeout: 0, ...config })).data.data
  },

  photo: async (uuid) => (await apiClient.get(`/clinic/photos/${uuid}/file`, { responseType: 'blob' })).data,
  stock: async (uuid, values) => (await apiClient.post(`/clinic/products/${uuid}/stock`, values)).data.data,
  stockHistory: async (uuid) => (await apiClient.get(`/clinic/products/${uuid}/stock`)).data.data,

  // The pharmacy: purchases into batches, supplier payments, returns either way, and its reports.
  purchases: async (params) => (await apiClient.get('/clinic/purchases', { params })).data,
  purchase: async (uuid) => (await apiClient.get(`/clinic/purchases/${uuid}`)).data.data,
  createPurchase: async (values) => (await apiClient.post('/clinic/purchases', values)).data.data,
  payPurchase: async (uuid, values) => (await apiClient.post(`/clinic/purchases/${uuid}/payments`, values)).data.data,
  returnPurchase: async (uuid, values) => (await apiClient.post(`/clinic/purchases/${uuid}/returns`, values)).data.data,
  paySupplier: async (uuid, values) => (await apiClient.post(`/clinic/suppliers/${uuid}/payments`, values)).data.data,
  returnSale: async (uuid, values) => (await apiClient.post(`/clinic/invoices/${uuid}/returns`, values)).data.data,
  saleReturns: async (uuid) => (await apiClient.get(`/clinic/invoices/${uuid}/returns`)).data.data,
  pharmacyReport: async (type, params) => (await apiClient.get(`/clinic/pharmacy-reports/${type}`, { params })).data.data,

  createInvoice: async (values) => (await apiClient.post('/clinic/invoices', values)).data.data,
  payInvoice: async (uuid, values) => (await apiClient.post(`/clinic/invoices/${uuid}/payments`, values)).data.data,
  voidInvoice: async (uuid, values) => (await apiClient.post(`/clinic/invoices/${uuid}/void`, values)).data.data,

  settings: async () => (await apiClient.get('/clinic/settings')).data.data,
  saveSettings: async (values) => (await apiClient.put('/clinic/settings', values)).data.data,
  users: async () => (await apiClient.get('/clinic/users')).data.data,
  saveUser: async (uuid, values) => (uuid ? await apiClient.put(`/clinic/users/${uuid}`, values) : await apiClient.post('/clinic/users', values)).data.data,
  notifications: async () => (await apiClient.get('/clinic/notifications')).data.data,
  readNotifications: async () => (await apiClient.post('/clinic/notifications/read')).data,
  audit: async (params) => (await apiClient.get('/clinic/audit', { params })).data,
}
