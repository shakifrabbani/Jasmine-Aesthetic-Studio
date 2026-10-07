import { apiClient } from '@/services/api/client'
import { ENDPOINTS } from '@/services/api/endpoints'
import { toFormData } from '@/utils/toFormData'

export const servicesApi = {
  list: async (params = {}) => {
    const { data } = await apiClient.get(ENDPOINTS.SERVICES.LIST, { params })
    return data
  },

  trashed: async (params = {}) => {
    const { data } = await apiClient.get(ENDPOINTS.SERVICES.TRASHED, { params })
    return data
  },

  categories: async () => {
    const { data } = await apiClient.get(ENDPOINTS.SERVICES.CATEGORIES)
    return data.data
  },

  show: async (uuid) => {
    const { data } = await apiClient.get(ENDPOINTS.SERVICES.show(uuid))
    return data.data
  },

  create: async (values) => {
    const { data } = await apiClient.post(ENDPOINTS.SERVICES.LIST, toFormData(values))
    return data.data
  },

  // PHP never populates $_FILES for a real PUT/PATCH body — only POST — so an
  // update that might include a new image goes out as POST with Laravel's
  // `_method` spoofing field instead of a literal axios `.put()`. The server
  // still treats it as PUT for routing/validation; see ServiceController's
  // class docblock for the other half of this.
  /** A salon-menu item at the branch in context: own price / sale price / hidden. */
  updateBranchSettings: async (uuid, values) => {
    const { data } = await apiClient.put(ENDPOINTS.SERVICES.branchSettings(uuid), values)
    return data.data
  },

  /** Back to the salon menu's price and visibility at the branch in context. */
  resetBranchSettings: async (uuid) => {
    const { data } = await apiClient.delete(ENDPOINTS.SERVICES.branchSettings(uuid))
    return data.data
  },

  update: async (uuid, values) => {
    const formData = toFormData(values)
    formData.append('_method', 'PUT')
    const { data } = await apiClient.post(ENDPOINTS.SERVICES.update(uuid), formData)
    return data.data
  },

  destroy: async (uuid) => {
    const { data } = await apiClient.delete(ENDPOINTS.SERVICES.destroy(uuid))
    return data
  },

  restore: async (uuid) => {
    const { data } = await apiClient.post(ENDPOINTS.SERVICES.restore(uuid))
    return data.data
  },

  bulkDelete: async (uuids) => {
    const { data } = await apiClient.post(ENDPOINTS.SERVICES.BULK_DELETE, { uuids })
    return data.data
  },

  bulkUpdateStatus: async (uuids, status) => {
    const { data } = await apiClient.post(ENDPOINTS.SERVICES.BULK_STATUS, { uuids, status })
    return data.data
  },
}
