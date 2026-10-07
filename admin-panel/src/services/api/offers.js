import { apiClient } from '@/services/api/client'
import { ENDPOINTS } from '@/services/api/endpoints'
import { toFormData } from '@/utils/toFormData'

export const offersApi = {
  list: async (params = {}) => {
    const { data } = await apiClient.get(ENDPOINTS.OFFERS.LIST, { params })
    return data
  },

  trashed: async (params = {}) => {
    const { data } = await apiClient.get(ENDPOINTS.OFFERS.TRASHED, { params })
    return data
  },

  create: async (values) => {
    const { data } = await apiClient.post(ENDPOINTS.OFFERS.LIST, toFormData(values))
    return data.data
  },

  // Same PUT-via-POST method-spoofing as services.js/gallery.js — PHP never
  // populates $_FILES on a real PUT/PATCH body.
  update: async (uuid, values) => {
    const formData = toFormData(values)
    formData.append('_method', 'PUT')
    const { data } = await apiClient.post(ENDPOINTS.OFFERS.update(uuid), formData)
    return data.data
  },

  destroy: async (uuid) => {
    const { data } = await apiClient.delete(ENDPOINTS.OFFERS.destroy(uuid))
    return data
  },

  restore: async (uuid) => {
    const { data } = await apiClient.post(ENDPOINTS.OFFERS.restore(uuid))
    return data.data
  },

  duplicate: async (uuid) => {
    const { data } = await apiClient.post(ENDPOINTS.OFFERS.duplicate(uuid))
    return data.data
  },

  activate: async (uuid) => {
    const { data } = await apiClient.post(ENDPOINTS.OFFERS.activate(uuid))
    return data.data
  },

  deactivate: async (uuid) => {
    const { data } = await apiClient.post(ENDPOINTS.OFFERS.deactivate(uuid))
    return data.data
  },
}
