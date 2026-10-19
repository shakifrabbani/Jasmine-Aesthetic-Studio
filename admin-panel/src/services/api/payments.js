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

  // `cashSessionUuid`: the counter whose drawer pays a cash refund out (optional).
  refund: async (uuid, cashSessionUuid) => {
    const { data } = await apiClient.post(ENDPOINTS.PAYMENTS.refund(uuid), cashSessionUuid ? { cash_session_uuid: cashSessionUuid } : {})
    return data.data
  },
}
