import { apiClient } from '@/services/api/client'
import { ENDPOINTS } from '@/services/api/endpoints'

export const branchesApi = {
  list: async (params = {}) => {
    const { data } = await apiClient.get(ENDPOINTS.BRANCHES.LIST, { params, headers: { 'X-Branch': 'all' } })
    return data
  },

  /** Every branch, compact — the switcher and branch pickers. */
  options: async () => {
    const { data } = await apiClient.get(ENDPOINTS.BRANCHES.OPTIONS, { headers: { 'X-Branch': 'all' } })
    return data.data
  },

  /**
   * Per-branch KPIs. Sent with an explicit "all" so it always compares every
   * branch, even while the switcher is focused on one.
   */
  overview: async () => {
    const { data } = await apiClient.get(ENDPOINTS.BRANCHES.OVERVIEW, { headers: { 'X-Branch': 'all' } })
    return data.data
  },

  show: async (uuid) => {
    const { data } = await apiClient.get(ENDPOINTS.BRANCHES.show(uuid), { headers: { 'X-Branch': 'all' } })
    return data.data
  },

  create: async (values) => {
    const { data } = await apiClient.post(ENDPOINTS.BRANCHES.LIST, values)
    return data.data
  },

  update: async (uuid, values) => {
    const { data } = await apiClient.put(ENDPOINTS.BRANCHES.update(uuid), values)
    return data.data
  },

  setStatus: async (uuid, status) => {
    const { data } = await apiClient.patch(ENDPOINTS.BRANCHES.status(uuid), { status })
    return data.data
  },

  destroy: async (uuid) => {
    const { data } = await apiClient.delete(ENDPOINTS.BRANCHES.destroy(uuid))
    return data
  },
}
