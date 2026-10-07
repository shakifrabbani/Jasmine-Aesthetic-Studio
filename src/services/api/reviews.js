import { apiClient } from '@/services/api/client'
import { ENDPOINTS } from '@/services/api/endpoints'

/**
 * The one write surface a guest visitor can reach for reviews — submitting
 * one. Kept separate from publicApi (services/api/public.js) since that
 * module is deliberately read-only, matching the backend's own
 * public/* vs public/reviews/* split (see PublicReviewController's docblock).
 */
export const reviewsApi = {
  submit: async (payload) => {
    const { data } = await apiClient.post(ENDPOINTS.public.reviews, payload)
    return data.data
  },
}
