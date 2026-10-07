import { apiClient } from '@/services/api/client'
import { ENDPOINTS } from '@/services/api/endpoints'
import { toFormData } from '@/utils/toFormData'

export const blogPostsApi = {
  list: async (params = {}) => {
    const { data } = await apiClient.get(ENDPOINTS.BLOG_POSTS.LIST, { params })
    return data
  },

  trashed: async (params = {}) => {
    const { data } = await apiClient.get(ENDPOINTS.BLOG_POSTS.TRASHED, { params })
    return data
  },

  create: async (values) => {
    const { data } = await apiClient.post(ENDPOINTS.BLOG_POSTS.LIST, toFormData(values))
    return data.data
  },

  // Same PUT-via-POST method-spoofing as every other image-owning module.
  update: async (uuid, values) => {
    const formData = toFormData(values)
    formData.append('_method', 'PUT')
    const { data } = await apiClient.post(ENDPOINTS.BLOG_POSTS.update(uuid), formData)
    return data.data
  },

  destroy: async (uuid) => {
    const { data } = await apiClient.delete(ENDPOINTS.BLOG_POSTS.destroy(uuid))
    return data
  },

  restore: async (uuid) => {
    const { data } = await apiClient.post(ENDPOINTS.BLOG_POSTS.restore(uuid))
    return data.data
  },

  reorder: async (uuids) => {
    const { data } = await apiClient.post(ENDPOINTS.BLOG_POSTS.REORDER, { uuids })
    return data
  },
}
