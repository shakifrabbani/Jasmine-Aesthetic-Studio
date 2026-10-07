import { apiClient } from '@/services/api/client'
import { ENDPOINTS } from '@/services/api/endpoints'
import { toFormData } from '@/utils/toFormData'

export const pageSeoApi = {
  list: async () => {
    const { data } = await apiClient.get(ENDPOINTS.PAGE_SEO.LIST)
    return data.data
  },

  update: async (pageKey, values) => {
    const formData = toFormData(values)
    formData.append('_method', 'PUT')
    const { data } = await apiClient.post(ENDPOINTS.PAGE_SEO.update(pageKey), formData)
    return data.data
  },
}
