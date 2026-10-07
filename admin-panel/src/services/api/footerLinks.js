import { apiClient } from '@/services/api/client'
import { ENDPOINTS } from '@/services/api/endpoints'

export const footerLinksApi = {
  list: async (params = {}) => {
    const { data } = await apiClient.get(ENDPOINTS.FOOTER_LINKS.LIST, { params })
    return data
  },

  trashed: async (params = {}) => {
    const { data } = await apiClient.get(ENDPOINTS.FOOTER_LINKS.TRASHED, { params })
    return data
  },

  create: async (values) => {
    const { data } = await apiClient.post(ENDPOINTS.FOOTER_LINKS.LIST, values)
    return data.data
  },

  update: async (uuid, values) => {
    const { data } = await apiClient.put(ENDPOINTS.FOOTER_LINKS.update(uuid), values)
    return data.data
  },

  destroy: async (uuid) => {
    const { data } = await apiClient.delete(ENDPOINTS.FOOTER_LINKS.destroy(uuid))
    return data
  },

  restore: async (uuid) => {
    const { data } = await apiClient.post(ENDPOINTS.FOOTER_LINKS.restore(uuid))
    return data.data
  },

  reorder: async (uuids) => {
    const { data } = await apiClient.post(ENDPOINTS.FOOTER_LINKS.REORDER, { uuids })
    return data
  },
}
