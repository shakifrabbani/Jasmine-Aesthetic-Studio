import { apiClient } from '@/services/api/client'
import { ENDPOINTS } from '@/services/api/endpoints'

/**
 * Thin transport layer — one function per endpoint, each returning the
 * envelope's `data` payload so callers never deal with the
 * {success, message, data} wrapper or the axios response object.
 */
export const authApi = {
  login: async (credentials) => {
    const { data } = await apiClient.post(ENDPOINTS.AUTH.LOGIN, credentials)
    return data.data
  },

  logout: async () => {
    const { data } = await apiClient.post(ENDPOINTS.AUTH.LOGOUT)
    return data
  },

  refresh: async () => {
    const { data } = await apiClient.post(ENDPOINTS.AUTH.REFRESH)
    return data.data
  },

  me: async () => {
    const { data } = await apiClient.get(ENDPOINTS.AUTH.ME)
    return data.data
  },

  forgotPassword: async (payload) => {
    const { data } = await apiClient.post(ENDPOINTS.AUTH.FORGOT_PASSWORD, payload)
    return data
  },

  resetPassword: async (payload) => {
    const { data } = await apiClient.post(ENDPOINTS.AUTH.RESET_PASSWORD, payload)
    return data
  },

  getProfile: async () => {
    const { data } = await apiClient.get(ENDPOINTS.PROFILE.SHOW)
    return data.data
  },

  updateProfile: async (payload) => {
    const { data } = await apiClient.patch(ENDPOINTS.PROFILE.UPDATE, payload)
    return data.data
  },

  changePassword: async (payload) => {
    const { data } = await apiClient.post(ENDPOINTS.PROFILE.CHANGE_PASSWORD, payload)
    return data
  },
}
