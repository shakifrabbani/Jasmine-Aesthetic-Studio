import { apiClient } from '@/services/api/client'
import { ENDPOINTS } from '@/services/api/endpoints'

// No image field on this entity — plain JSON, same reasoning as
// pricingPlans.js (avoids the multipart empty-array headache entirely).
export const couponsApi = {
  list: async (params = {}) => {
    const { data } = await apiClient.get(ENDPOINTS.COUPONS.LIST, { params })
    return data
  },

  trashed: async (params = {}) => {
    const { data } = await apiClient.get(ENDPOINTS.COUPONS.TRASHED, { params })
    return data
  },

  create: async (values) => {
    const { data } = await apiClient.post(ENDPOINTS.COUPONS.LIST, values)
    return data.data
  },

  update: async (uuid, values) => {
    const { data } = await apiClient.put(ENDPOINTS.COUPONS.update(uuid), values)
    return data.data
  },

  destroy: async (uuid) => {
    const { data } = await apiClient.delete(ENDPOINTS.COUPONS.destroy(uuid))
    return data
  },

  restore: async (uuid) => {
    const { data } = await apiClient.post(ENDPOINTS.COUPONS.restore(uuid))
    return data.data
  },

  // Every use of a coupon (each is a bill) — newest first.
  redemptions: async (uuid, params = {}) => {
    const { data } = await apiClient.get(ENDPOINTS.COUPONS.redemptions(uuid), { params })
    return data
  },

  validateCode: async (payload) => {
    const { data } = await apiClient.post(ENDPOINTS.COUPONS.VALIDATE, payload)
    return data.data
  },
}
