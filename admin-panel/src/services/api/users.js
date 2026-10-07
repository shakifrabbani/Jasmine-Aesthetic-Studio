import { apiClient } from '@/services/api/client'
import { ENDPOINTS } from '@/services/api/endpoints'

/** Sign-in accounts — Super Admins, Branch Admins and POS logins (the API scopes what each may see). */
export const usersApi = {
  list: async (params = {}) => {
    const { data } = await apiClient.get(ENDPOINTS.USERS.LIST, { params })
    return data
  },

  create: async (values) => {
    const { data } = await apiClient.post(ENDPOINTS.USERS.LIST, values)
    return data.data
  },

  update: async (uuid, values) => {
    const { data } = await apiClient.put(ENDPOINTS.USERS.update(uuid), values)
    return data.data
  },

  resetPassword: async (uuid, values) => {
    const { data } = await apiClient.post(ENDPOINTS.USERS.resetPassword(uuid), values)
    return data.data
  },

  destroy: async (uuid) => {
    const { data } = await apiClient.delete(ENDPOINTS.USERS.destroy(uuid))
    return data
  },
}
