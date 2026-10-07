import { apiClient } from '@/services/api/client'
import { ENDPOINTS } from '@/services/api/endpoints'

export const financeDashboardApi = {
  stats: async () => {
    const { data } = await apiClient.get(ENDPOINTS.FINANCE.STATS)
    return data.data
  },

  revenueChart: async (months = 12) => {
    const { data } = await apiClient.get(ENDPOINTS.FINANCE.REVENUE_CHART, { params: { months } })
    return data.data
  },

  expenseChart: async (months = 12) => {
    const { data } = await apiClient.get(ENDPOINTS.FINANCE.EXPENSE_CHART, { params: { months } })
    return data.data
  },

  profitChart: async (months = 12) => {
    const { data } = await apiClient.get(ENDPOINTS.FINANCE.PROFIT_CHART, { params: { months } })
    return data.data
  },

  appointmentChart: async (months = 12) => {
    const { data } = await apiClient.get(ENDPOINTS.FINANCE.APPOINTMENT_CHART, { params: { months } })
    return data.data
  },

  popularServices: async (limit = 8) => {
    const { data } = await apiClient.get(ENDPOINTS.FINANCE.POPULAR_SERVICES, { params: { limit } })
    return data.data
  },

  staffPerformance: async (limit = 8) => {
    const { data } = await apiClient.get(ENDPOINTS.FINANCE.STAFF_PERFORMANCE, { params: { limit } })
    return data.data
  },
}
