import { apiClient } from '@/services/api/client'
import { ENDPOINTS } from '@/services/api/endpoints'

export const paymentsApi = {
  list: async (params = {}) => {
    const { data } = await apiClient.get(ENDPOINTS.PAYMENTS.LIST, { params })
    return data
  },

  show: async (uuid) => {
    const { data } = await apiClient.get(ENDPOINTS.PAYMENTS.show(uuid))
    return data.data
  },

  record: async (values) => {
    const { data } = await apiClient.post(ENDPOINTS.PAYMENTS.LIST, values)
    return data.data
  },

  refund: async (uuid) => {
    const { data } = await apiClient.post(ENDPOINTS.PAYMENTS.refund(uuid))
    return data.data
  },
}
