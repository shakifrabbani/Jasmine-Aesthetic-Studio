import { apiClient } from '@/services/api/client'
import { ENDPOINTS } from '@/services/api/endpoints'

export const featureItemsApi = {
  list: async (params = {}) => {
    const { data } = await apiClient.get(ENDPOINTS.FEATURE_ITEMS.LIST, { params })
    return data
  },

  trashed: async (params = {}) => {
    const { data } = await apiClient.get(ENDPOINTS.FEATURE_ITEMS.TRASHED, { params })
    return data
  },

  create: async (values) => {
    const { data } = await apiClient.post(ENDPOINTS.FEATURE_ITEMS.LIST, values)
    return data.data
  },

  update: async (uuid, values) => {
    const { data } = await apiClient.put(ENDPOINTS.FEATURE_ITEMS.update(uuid), values)
    return data.data
  },

  destroy: async (uuid) => {
    const { data } = await apiClient.delete(ENDPOINTS.FEATURE_ITEMS.destroy(uuid))
    return data
  },

  restore: async (uuid) => {
    const { data } = await apiClient.post(ENDPOINTS.FEATURE_ITEMS.restore(uuid))
    return data.data
  },

  activate: async (uuid) => {
    const { data } = await apiClient.post(ENDPOINTS.FEATURE_ITEMS.activate(uuid))
    return data.data
  },

  deactivate: async (uuid) => {
    const { data } = await apiClient.post(ENDPOINTS.FEATURE_ITEMS.deactivate(uuid))
    return data.data
  },

  reorder: async (uuids) => {
    const { data } = await apiClient.post(ENDPOINTS.FEATURE_ITEMS.REORDER, { uuids })
    return data
  },
}
