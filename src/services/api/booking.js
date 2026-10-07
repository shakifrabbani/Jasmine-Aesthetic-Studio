import { apiClient } from '@/services/api/client'
import { ENDPOINTS } from '@/services/api/endpoints'

/**
 * The one write surface a guest visitor can reach — creating/checking an
 * appointment request. Kept separate from publicApi (services/api/public.js)
 * since that module is deliberately read-only, matching the backend's own
 * public/* vs public/appointments/* split.
 */
export const bookingApi = {
  checkAvailability: async (payload) => {
    const { data } = await apiClient.post(ENDPOINTS.public.appointments.checkAvailability, payload)
    return data.data
  },

  createAppointment: async (payload) => {
    const { data } = await apiClient.post(ENDPOINTS.public.appointments.store, payload)
    return data.data
  },
}
