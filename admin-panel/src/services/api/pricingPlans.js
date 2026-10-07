import { apiClient } from '@/services/api/client'
import { ENDPOINTS } from '@/services/api/endpoints'

// No image field on this entity — plain JSON all the way through, unlike
// services/gallery/offers which need multipart + PUT-spoofing for uploads.
export const pricingPlansApi = {
  list: async (params = {}) => {
    const { data } = await apiClient.get(ENDPOINTS.PRICING_PLANS.LIST, { params })
    return data
  },

  trashed: async (params = {}) => {
    const { data } = await apiClient.get(ENDPOINTS.PRICING_PLANS.TRASHED, { params })
    return data
  },

  create: async (values) => {
    const { data } = await apiClient.post(ENDPOINTS.PRICING_PLANS.LIST, values)
    return data.data
  },

  update: async (uuid, values) => {
    const { data } = await apiClient.put(ENDPOINTS.PRICING_PLANS.update(uuid), values)
    return data.data
  },

  destroy: async (uuid) => {
    const { data } = await apiClient.delete(ENDPOINTS.PRICING_PLANS.destroy(uuid))
    return data
  },

  restore: async (uuid) => {
    const { data } = await apiClient.post(ENDPOINTS.PRICING_PLANS.restore(uuid))
    return data.data
  },

  duplicate: async (uuid) => {
    const { data } = await apiClient.post(ENDPOINTS.PRICING_PLANS.duplicate(uuid))
    return data.data
  },

  reorder: async (uuids) => {
    const { data } = await apiClient.post(ENDPOINTS.PRICING_PLANS.REORDER, { uuids })
    return data
  },

  bulkDelete: async (uuids) => {
    const { data } = await apiClient.post(ENDPOINTS.PRICING_PLANS.BULK_DELETE, { uuids })
    return data.data
  },

  bulkUpdateStatus: async (uuids, status) => {
    const { data } = await apiClient.post(ENDPOINTS.PRICING_PLANS.BULK_STATUS, { uuids, status })
    return data.data
  },
}
