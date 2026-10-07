import { apiClient } from '@/services/api/client'
import { ENDPOINTS } from '@/services/api/endpoints'

export const kioskApi = {
  stats: async () => {
    const { data } = await apiClient.get(ENDPOINTS.KIOSK.STATS)
    return data.data
  },
}
