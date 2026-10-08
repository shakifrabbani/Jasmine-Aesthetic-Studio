import { apiClient } from '@/services/api/client'
import { ENDPOINTS } from '@/services/api/endpoints'

export const kioskApi = {
  stats: async () => {
    const { data } = await apiClient.get(ENDPOINTS.KIOSK.STATS)
    return data.data
  },
  /** A Branch Admin's home screen: their till's day, trend and best sellers. */
  dashboard: async (days = 14) => {
    const { data } = await apiClient.get(ENDPOINTS.KIOSK.DASHBOARD, { params: { days } })
    return data.data
  },
}
