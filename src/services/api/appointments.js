import { apiClient } from './client'
import { ENDPOINTS } from './endpoints'

/**
 * Example resource module — the pattern every future feature (services,
 * contact form, etc.) should follow: one file per resource, thin functions
 * that return the promise so callers control loading/error state.
 */
export function createAppointment(payload) {
  return apiClient.post(ENDPOINTS.appointments, payload)
}

export function getAvailableSlots(date) {
  return apiClient.get(ENDPOINTS.appointments, { params: { date } })
}
