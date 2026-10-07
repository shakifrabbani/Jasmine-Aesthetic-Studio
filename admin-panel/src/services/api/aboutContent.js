import { apiClient } from '@/services/api/client'
import { ENDPOINTS } from '@/services/api/endpoints'
import { toFormData } from '@/utils/toFormData'

export const aboutContentApi = {
  show: async () => {
    const { data } = await apiClient.get(ENDPOINTS.ABOUT_CONTENT.SHOW)
    return data.data
  },

  // Built manually rather than via toFormData() — newImages is an array of
  // File objects, which toFormData's array branch (built for arrays of
  // uuids/strings) would stringify wrong. Same reasoning as gallery.js's
  // bulkUpload().
  update: async (values, newImages = [], removeImages = []) => {
    const formData = toFormData(values)
    formData.append('_method', 'PUT')
    newImages.forEach((file) => formData.append('new_images[]', file))
    removeImages.forEach((path) => formData.append('remove_images[]', path))
    const { data } = await apiClient.post(ENDPOINTS.ABOUT_CONTENT.UPDATE, formData)
    return data.data
  },
}
