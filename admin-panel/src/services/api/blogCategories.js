import { apiClient } from '@/services/api/client'
import { ENDPOINTS } from '@/services/api/endpoints'
import { toFormData } from '@/utils/toFormData'

export const blogCategoriesApi = {
  list: async (params = {}) => {
    const { data } = await apiClient.get(ENDPOINTS.BLOG_CATEGORIES.LIST, { params })
    return data
  },

  trashed: async (params = {}) => {
    const { data } = await apiClient.get(ENDPOINTS.BLOG_CATEGORIES.TRASHED, { params })
    return data
  },

  create: async (values) => {
    const { data } = await apiClient.post(ENDPOINTS.BLOG_CATEGORIES.LIST, toFormData(values))
    return data.data
  },

  update: async (uuid, values) => {
    const formData = toFormData(values)
    formData.append('_method', 'PUT')
    const { data } = await apiClient.post(ENDPOINTS.BLOG_CATEGORIES.update(uuid), formData)
    return data.data
  },

  destroy: async (uuid) => {
    const { data } = await apiClient.delete(ENDPOINTS.BLOG_CATEGORIES.destroy(uuid))
    return data
  },

  restore: async (uuid) => {
    const { data } = await apiClient.post(ENDPOINTS.BLOG_CATEGORIES.restore(uuid))
    return data.data
  },
}
