import { apiClient } from '@/services/api/client'
import { ENDPOINTS } from '@/services/api/endpoints'

/** Counter sessions (Day Open → Counter Close) of the branches in view, and the collections report. */
export const cashSessionsApi = {
  list: async (params = {}) => {
    const { data } = await apiClient.get(ENDPOINTS.CASH_SESSIONS.LIST, { params })
    return data
  },

  show: async (uuid) => {
    const { data } = await apiClient.get(ENDPOINTS.CASH_SESSIONS.show(uuid))
    return data.data
  },

  reopen: async ({ uuid, reason }) => {
    const { data } = await apiClient.post(ENDPOINTS.CASH_SESSIONS.reopen(uuid), { reason })
    return data.data
  },

  collections: async (params) => {
    const { data } = await apiClient.get(ENDPOINTS.CASH_SESSIONS.COLLECTIONS, { params })
    return data.data
  },
}
