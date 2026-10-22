import { apiClient } from '@/services/api/client'
import { ENDPOINTS } from '@/services/api/endpoints'
import { toFormData } from '@/utils/toFormData'

export const productsApi = {
  list: async (params = {}) => {
    const { data } = await apiClient.get(ENDPOINTS.PRODUCTS.LIST, { params })
    return data
  },

  create: async (values) => {
    const { data } = await apiClient.post(ENDPOINTS.PRODUCTS.LIST, toFormData(values))
    return data.data
  },

  // Multipart (a replacement image) needs a real POST — see services.js's update().
  update: async (uuid, values) => {
    const formData = toFormData(values)
    formData.append('_method', 'PUT')
    const { data } = await apiClient.post(ENDPOINTS.PRODUCTS.update(uuid), formData)
    return data.data
  },

  destroy: async (uuid) => {
    const { data } = await apiClient.delete(ENDPOINTS.PRODUCTS.destroy(uuid))
    return data
  },

  /** A recorded stock change: { type: 'restock' | 'adjustment', change: signed whole number, note }. */
  adjustStock: async (uuid, values) => {
    const { data } = await apiClient.post(ENDPOINTS.PRODUCTS.stock(uuid), values)
    return data.data
  },

  movements: async (uuid, params = {}) => {
    const { data } = await apiClient.get(ENDPOINTS.PRODUCTS.movements(uuid), { params })
    return data
  },
}
