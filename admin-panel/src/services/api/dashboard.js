import { apiClient } from '@/services/api/client'
import { ENDPOINTS } from '@/services/api/endpoints'

/** One function per dashboard section; each unwraps the response envelope. */
export const dashboardApi = {
  stats: async () => {
    const { data } = await apiClient.get(ENDPOINTS.DASHBOARD.STATS, { headers: { 'X-Branch': 'all' } })
    return data.data
  },

  revenue: async (months = 12) => {
    const { data } = await apiClient.get(ENDPOINTS.DASHBOARD.REVENUE, { headers: { 'X-Branch': 'all' }, params: { months } })
    return data.data
  },

  paymentMethods: async () => {
    const { data } = await apiClient.get(ENDPOINTS.DASHBOARD.PAYMENT_METHODS, { headers: { 'X-Branch': 'all' } })
    return data.data
  },

  recentCustomers: async (limit = 5) => {
    const { data } = await apiClient.get(ENDPOINTS.DASHBOARD.RECENT_CUSTOMERS, { headers: { 'X-Branch': 'all' }, params: { limit } })
    return data.data
  },

  recentBookings: async (limit = 5) => {
    const { data } = await apiClient.get(ENDPOINTS.DASHBOARD.RECENT_BOOKINGS, { headers: { 'X-Branch': 'all' }, params: { limit } })
    return data.data
  },

  activities: async (limit = 8) => {
    const { data } = await apiClient.get(ENDPOINTS.DASHBOARD.ACTIVITIES, { headers: { 'X-Branch': 'all' }, params: { limit } })
    return data.data
  },

  calendar: async ({ year, month } = {}) => {
    const { data } = await apiClient.get(ENDPOINTS.DASHBOARD.CALENDAR, { headers: { 'X-Branch': 'all' }, params: { year, month } })
    return data.data
  },
}
