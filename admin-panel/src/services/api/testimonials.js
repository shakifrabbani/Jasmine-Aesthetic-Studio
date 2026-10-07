import { apiClient } from '@/services/api/client'
import { ENDPOINTS } from '@/services/api/endpoints'
import { toFormData } from '@/utils/toFormData'

export const testimonialsApi = {
  list: async (params = {}) => {
    const { data } = await apiClient.get(ENDPOINTS.TESTIMONIALS.LIST, { params })
    return data
  },

  trashed: async (params = {}) => {
    const { data } = await apiClient.get(ENDPOINTS.TESTIMONIALS.TRASHED, { params })
    return data
  },

  create: async (values) => {
    const { data } = await apiClient.post(ENDPOINTS.TESTIMONIALS.LIST, toFormData(values))
    return data.data
  },

  update: async (uuid, values) => {
    const formData = toFormData(values)
    formData.append('_method', 'PUT')
    const { data } = await apiClient.post(ENDPOINTS.TESTIMONIALS.update(uuid), formData)
    return data.data
  },

  updateStatus: async (uuid, status) => {
    const { data } = await apiClient.patch(ENDPOINTS.TESTIMONIALS.status(uuid), { status })
    return data.data
  },

  destroy: async (uuid) => {
    const { data } = await apiClient.delete(ENDPOINTS.TESTIMONIALS.destroy(uuid))
    return data
  },

  restore: async (uuid) => {
    const { data } = await apiClient.post(ENDPOINTS.TESTIMONIALS.restore(uuid))
    return data.data
  },

  publish: async (uuid) => {
    const { data } = await apiClient.post(ENDPOINTS.TESTIMONIALS.publish(uuid))
    return data.data
  },

  unpublish: async (uuid) => {
    const { data } = await apiClient.post(ENDPOINTS.TESTIMONIALS.unpublish(uuid))
    return data.data
  },

  reorder: async (uuids) => {
    const { data } = await apiClient.post(ENDPOINTS.TESTIMONIALS.REORDER, { uuids })
    return data
  },
}
