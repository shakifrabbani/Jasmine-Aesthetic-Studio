import { apiClient } from '@/services/api/client'
import { ENDPOINTS } from '@/services/api/endpoints'

/** One function per dashboard section; each unwraps the response envelope. */
export const dashboardApi = {
  stats: async () => {
    const { data } = await apiClient.get(ENDPOINTS.DASHBOARD.STATS)
    return data.data
  },

  revenue: async (months = 12) => {
    const { data } = await apiClient.get(ENDPOINTS.DASHBOARD.REVENUE, { params: { months } })
    return data.data
  },

  paymentMethods: async () => {
    const { data } = await apiClient.get(ENDPOINTS.DASHBOARD.PAYMENT_METHODS)
    return data.data
  },

  recentCustomers: async (limit = 5) => {
    const { data } = await apiClient.get(ENDPOINTS.DASHBOARD.RECENT_CUSTOMERS, { params: { limit } })
    return data.data
  },

  recentBookings: async (limit = 5) => {
    const { data } = await apiClient.get(ENDPOINTS.DASHBOARD.RECENT_BOOKINGS, { params: { limit } })
    return data.data
  },

  activities: async (limit = 8) => {
    const { data } = await apiClient.get(ENDPOINTS.DASHBOARD.ACTIVITIES, { params: { limit } })
    return data.data
  },

  calendar: async ({ year, month } = {}) => {
    const { data } = await apiClient.get(ENDPOINTS.DASHBOARD.CALENDAR, { params: { year, month } })
    return data.data
  },
}
