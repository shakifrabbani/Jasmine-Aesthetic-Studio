import { apiClient } from '@/services/api/client'
import { ENDPOINTS } from '@/services/api/endpoints'
import { toFormData } from '@/utils/toFormData'

export const websiteSettingsApi = {
  show: async () => {
    const { data } = await apiClient.get(ENDPOINTS.WEBSITE_SETTINGS.SHOW)
    return data.data
  },

  // logo/favicon force multipart — toFormData() JSON-stringifies the nested
  // business_hours/social_media/booking_settings objects, and the backend's
  // UpdateWebsiteSettingRequest::prepareForValidation() decodes them back.
  update: async (values) => {
    const formData = toFormData(values)
    formData.append('_method', 'PUT')
    const { data } = await apiClient.post(ENDPOINTS.WEBSITE_SETTINGS.UPDATE, formData)
    return data.data
  },
}
