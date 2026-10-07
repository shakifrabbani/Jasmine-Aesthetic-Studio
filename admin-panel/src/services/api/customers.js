import { apiClient } from '@/services/api/client'
import { ENDPOINTS } from '@/services/api/endpoints'
import { toFormData } from '@/utils/toFormData'

export const customersApi = {
  list: async (params = {}) => {
    const { data } = await apiClient.get(ENDPOINTS.CUSTOMERS.LIST, { params })
    return data
  },

  show: async (uuid) => {
    const { data } = await apiClient.get(ENDPOINTS.CUSTOMERS.show(uuid))
    return data.data
  },

  create: async (values) => {
    const { data } = await apiClient.post(ENDPOINTS.CUSTOMERS.LIST, toFormData(values))
    return data.data
  },

  // Same PUT-via-POST method-spoofing as every other image-owning module.
  update: async (uuid, values) => {
    const formData = toFormData(values)
    formData.append('_method', 'PUT')
    const { data } = await apiClient.post(ENDPOINTS.CUSTOMERS.update(uuid), formData)
    return data.data
  },

  destroy: async (uuid) => {
    const { data } = await apiClient.delete(ENDPOINTS.CUSTOMERS.destroy(uuid))
    return data
  },

  adjustRewardPoints: async (uuid, points, reason) => {
    const { data } = await apiClient.post(ENDPOINTS.CUSTOMERS.rewardPoints(uuid), { points, reason })
    return data.data
  },

  reviews: async (uuid) => {
    const { data } = await apiClient.get(ENDPOINTS.CUSTOMERS.reviews(uuid))
    return data.data
  },

  /** Triggers a browser download rather than returning data — CSV, not JSON. */
  exportCsv: async (params = {}) => {
    const response = await apiClient.get(ENDPOINTS.CUSTOMERS.EXPORT, { params, responseType: 'blob' })
    const url = URL.createObjectURL(response.data)
    const link = document.createElement('a')
    link.href = url
    link.download = `customers-${new Date().toISOString().slice(0, 10)}.csv`
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
  },
}

export const reviewsApi = {
  updateStatus: async (uuid, status) => {
    const { data } = await apiClient.patch(ENDPOINTS.REVIEWS.status(uuid), { status })
    return data.data
  },

  destroy: async (uuid) => {
    const { data } = await apiClient.delete(ENDPOINTS.REVIEWS.destroy(uuid))
    return data
  },
}
