import { apiClient } from '@/services/api/client'
import { ENDPOINTS } from '@/services/api/endpoints'

/** A Branch Admin's own branch (contact, hours, receipt footer) and the POS app download. */
export const myBranchApi = {
  show: async () => {
    const { data } = await apiClient.get(ENDPOINTS.MY_BRANCH)
    return data.data
  },

  update: async (values) => {
    const { data } = await apiClient.put(ENDPOINTS.MY_BRANCH, values)
    return data.data
  },

  posApp: async () => {
    const { data } = await apiClient.get(ENDPOINTS.POS_APP)
    return data.data
  },
}
