import { apiClient } from '@/services/api/client'
import { ENDPOINTS } from '@/services/api/endpoints'

export const faqsApi = {
  list: async (params = {}) => {
    const { data } = await apiClient.get(ENDPOINTS.FAQS.LIST, { params })
    return data
  },

  trashed: async (params = {}) => {
    const { data } = await apiClient.get(ENDPOINTS.FAQS.TRASHED, { params })
    return data
  },

  create: async (values) => {
    const { data } = await apiClient.post(ENDPOINTS.FAQS.LIST, values)
    return data.data
  },

  update: async (uuid, values) => {
    const { data } = await apiClient.put(ENDPOINTS.FAQS.update(uuid), values)
    return data.data
  },

  destroy: async (uuid) => {
    const { data } = await apiClient.delete(ENDPOINTS.FAQS.destroy(uuid))
    return data
  },

  restore: async (uuid) => {
    const { data } = await apiClient.post(ENDPOINTS.FAQS.restore(uuid))
    return data.data
  },

  reorder: async (uuids) => {
    const { data } = await apiClient.post(ENDPOINTS.FAQS.REORDER, { uuids })
    return data
  },
}
