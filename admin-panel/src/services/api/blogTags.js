import { apiClient } from '@/services/api/client'
import { ENDPOINTS } from '@/services/api/endpoints'

export const blogTagsApi = {
  list: async (params = {}) => {
    const { data } = await apiClient.get(ENDPOINTS.BLOG_TAGS.LIST, { params })
    return data
  },

  // Unpaginated — populates the post form's tag picker.
  all: async () => {
    const { data } = await apiClient.get(ENDPOINTS.BLOG_TAGS.ALL)
    return data.data
  },

  create: async (values) => {
    const { data } = await apiClient.post(ENDPOINTS.BLOG_TAGS.LIST, values)
    return data.data
  },

  update: async (uuid, values) => {
    const { data } = await apiClient.put(ENDPOINTS.BLOG_TAGS.update(uuid), values)
    return data.data
  },

  destroy: async (uuid) => {
    const { data } = await apiClient.delete(ENDPOINTS.BLOG_TAGS.destroy(uuid))
    return data
  },
}
