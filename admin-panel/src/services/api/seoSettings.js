import { apiClient } from '@/services/api/client'
import { ENDPOINTS } from '@/services/api/endpoints'
import { toFormData } from '@/utils/toFormData'

export const seoSettingsApi = {
  show: async () => {
    const { data } = await apiClient.get(ENDPOINTS.SEO_SETTINGS.SHOW)
    return data.data
  },

  update: async (values) => {
    const formData = toFormData(values)
    formData.append('_method', 'PUT')
    const { data } = await apiClient.post(ENDPOINTS.SEO_SETTINGS.UPDATE, formData)
    return data.data
  },
}
