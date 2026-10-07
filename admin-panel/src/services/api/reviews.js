import { apiClient } from '@/services/api/client'
import { ENDPOINTS } from '@/services/api/endpoints'

// Standalone, top-level reviews surface. Distinct from the nested
// `reviewsApi` in customers.js (used by CustomerDetailDrawer's
// ReviewsSection) — same backend resource, different UI context.
export const reviewsApi = {
  list: async (params = {}) => {
    const { data } = await apiClient.get(ENDPOINTS.REVIEWS.LIST, { params })
    return data
  },

  trashed: async (params = {}) => {
    const { data } = await apiClient.get(ENDPOINTS.REVIEWS.TRASHED, { params })
    return data
  },

  updateStatus: async (uuid, status) => {
    const { data } = await apiClient.patch(ENDPOINTS.REVIEWS.status(uuid), { status })
    return data.data
  },

  hide: async (uuid) => {
    const { data } = await apiClient.post(ENDPOINTS.REVIEWS.hide(uuid))
    return data.data
  },

  reply: async (uuid, adminReply) => {
    const { data } = await apiClient.post(ENDPOINTS.REVIEWS.reply(uuid), { admin_reply: adminReply })
    return data.data
  },

  destroy: async (uuid) => {
    const { data } = await apiClient.delete(ENDPOINTS.REVIEWS.destroy(uuid))
    return data
  },

  restore: async (uuid) => {
    const { data } = await apiClient.post(ENDPOINTS.REVIEWS.restore(uuid))
    return data.data
  },
}
