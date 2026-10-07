import { apiClient } from '@/services/api/client'
import { ENDPOINTS } from '@/services/api/endpoints'

export const mediaFoldersApi = {
  list: async () => {
    const { data } = await apiClient.get(ENDPOINTS.MEDIA_FOLDERS.LIST)
    return data.data
  },

  create: async (values) => {
    const { data } = await apiClient.post(ENDPOINTS.MEDIA_FOLDERS.LIST, values)
    return data.data
  },

  update: async (uuid, values) => {
    const { data } = await apiClient.put(ENDPOINTS.MEDIA_FOLDERS.update(uuid), values)
    return data.data
  },

  destroy: async (uuid) => {
    const { data } = await apiClient.delete(ENDPOINTS.MEDIA_FOLDERS.destroy(uuid))
    return data
  },
}
