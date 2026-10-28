import { apiClient } from '@/services/api/client'
import { ENDPOINTS } from '@/services/api/endpoints'
import { toFormData } from '@/utils/toFormData'

export const categoriesApi = {
  list: async (params = {}) => {
    const { data } = await apiClient.get(ENDPOINTS.CATEGORIES.LIST, { params })
    return data
  },

  create: async (values) => {
    const { data } = await apiClient.post(ENDPOINTS.CATEGORIES.LIST, toFormData(values))
    return data.data
  },

  // See services.js's update() — same PHP $_FILES-on-PUT limitation applies here.
  update: async (uuid, values) => {
    const formData = toFormData(values)
    formData.append('_method', 'PUT')
    const { data } = await apiClient.post(ENDPOINTS.CATEGORIES.update(uuid), formData)
    return data.data
  },

  destroy: async (uuid) => {
    const { data } = await apiClient.delete(ENDPOINTS.CATEGORIES.destroy(uuid))
    return data
  },

  bulkUpdateStatus: async (uuids, status) => {
    const { data } = await apiClient.post(ENDPOINTS.CATEGORIES.BULK_STATUS, { uuids, status })
    return data.data
  },

  bulkDelete: async (uuids) => {
    const { data } = await apiClient.post(ENDPOINTS.CATEGORIES.BULK_DELETE, { uuids })
    return data.data
  },
}
