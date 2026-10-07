import { apiClient } from '@/services/api/client'
import { ENDPOINTS } from '@/services/api/endpoints'

export const homepageSectionsApi = {
  list: async () => {
    const { data } = await apiClient.get(ENDPOINTS.HOMEPAGE_SECTIONS.LIST)
    return data.data
  },

  update: async (sectionKey, values) => {
    const { data } = await apiClient.put(ENDPOINTS.HOMEPAGE_SECTIONS.update(sectionKey), values)
    return data.data
  },
}
