import { apiClient } from '@/services/api/client'
import { ENDPOINTS } from '@/services/api/endpoints'
import { toFormData } from '@/utils/toFormData'
import { downloadBlob } from '@/utils/downloadBlob'

export const expensesApi = {
  list: async (params = {}) => {
    const { data } = await apiClient.get(ENDPOINTS.EXPENSES.LIST, { params })
    return data
  },

  trashed: async (params = {}) => {
    const { data } = await apiClient.get(ENDPOINTS.EXPENSES.TRASHED, { params })
    return data
  },

  show: async (uuid) => {
    const { data } = await apiClient.get(ENDPOINTS.EXPENSES.show(uuid))
    return data.data
  },

  create: async (values) => {
    const { data } = await apiClient.post(ENDPOINTS.EXPENSES.LIST, toFormData(values))
    return data.data
  },

  update: async (uuid, values) => {
    const formData = toFormData(values)
    formData.append('_method', 'PUT')
    const { data } = await apiClient.post(ENDPOINTS.EXPENSES.update(uuid), formData)
    return data.data
  },

  destroy: async (uuid) => {
    const { data } = await apiClient.delete(ENDPOINTS.EXPENSES.destroy(uuid))
    return data
  },

  restore: async (uuid) => {
    const { data } = await apiClient.post(ENDPOINTS.EXPENSES.restore(uuid))
    return data.data
  },

  exportCsv: async (params = {}) => {
    const response = await apiClient.get(ENDPOINTS.EXPENSES.EXPORT, { params, responseType: 'blob' })
    downloadBlob(response.data, `expenses-${new Date().toISOString().slice(0, 10)}.csv`)
  },
}
