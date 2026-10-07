import { apiClient } from '@/services/api/client'
import { ENDPOINTS } from '@/services/api/endpoints'
import { toFormData } from '@/utils/toFormData'

export const heroSlidesApi = {
  list: async (params = {}) => {
    const { data } = await apiClient.get(ENDPOINTS.HERO_SLIDES.LIST, { params })
    return data
  },

  trashed: async (params = {}) => {
    const { data } = await apiClient.get(ENDPOINTS.HERO_SLIDES.TRASHED, { params })
    return data
  },

  create: async (values) => {
    const { data } = await apiClient.post(ENDPOINTS.HERO_SLIDES.LIST, toFormData(values))
    return data.data
  },

  update: async (uuid, values) => {
    const formData = toFormData(values)
    formData.append('_method', 'PUT')
    const { data } = await apiClient.post(ENDPOINTS.HERO_SLIDES.update(uuid), formData)
    return data.data
  },

  destroy: async (uuid) => {
    const { data } = await apiClient.delete(ENDPOINTS.HERO_SLIDES.destroy(uuid))
    return data
  },

  restore: async (uuid) => {
    const { data } = await apiClient.post(ENDPOINTS.HERO_SLIDES.restore(uuid))
    return data.data
  },

  activate: async (uuid) => {
    const { data } = await apiClient.post(ENDPOINTS.HERO_SLIDES.activate(uuid))
    return data.data
  },

  deactivate: async (uuid) => {
    const { data } = await apiClient.post(ENDPOINTS.HERO_SLIDES.deactivate(uuid))
    return data.data
  },

  reorder: async (uuids) => {
    const { data } = await apiClient.post(ENDPOINTS.HERO_SLIDES.REORDER, { uuids })
    return data
  },
}
