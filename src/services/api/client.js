import axios from 'axios'
import { env } from '@/config/env'

/**
 * Shared Axios instance. All feature-level API modules should import this
 * instead of calling axios directly, so base URL/headers/interceptors stay
 * centralized in one place.
 */
export const apiClient = axios.create({
  baseURL: env.apiUrl,
  headers: {
    'Content-Type': 'application/json',
  },
})

apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem('accessToken')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (env.isDev) {
      console.error('[API Error]', error.response?.status, error.response?.data ?? error.message)
    }
    return Promise.reject(error)
  },
)
