import { apiClient } from '@/services/api/client'
import { ENDPOINTS } from '@/services/api/endpoints'
import { toFormData } from '@/utils/toFormData'

export const galleryApi = {
  list: async (params = {}) => {
    const { data } = await apiClient.get(ENDPOINTS.GALLERY.LIST, { params })
    return data
  },

  trashed: async (params = {}) => {
    const { data } = await apiClient.get(ENDPOINTS.GALLERY.TRASHED, { params })
    return data
  },

  categories: async () => {
    const { data } = await apiClient.get(ENDPOINTS.GALLERY.CATEGORIES)
    return data.data
  },

  create: async (values) => {
    const { data } = await apiClient.post(ENDPOINTS.GALLERY.LIST, toFormData(values))
    return data.data
  },

  // One shared category/status/featured set applied to every file — see
  // GalleryService::createBatch()'s docblock for why per-file titles aren't
  // collected here (derived server-side from each filename instead).
  bulkUpload: async ({ images, category, status, is_featured }) => {
    const formData = new FormData()
    images.forEach((file) => formData.append('images[]', file))
    formData.append('category', category)
    formData.append('status', status)
    formData.append('is_featured', is_featured ? '1' : '0')
    const { data } = await apiClient.post(ENDPOINTS.GALLERY.BULK_UPLOAD, formData)
    return data.data
  },

  // Same PUT-via-POST method-spoofing as services.js — PHP never populates
  // $_FILES on a real PUT/PATCH body.
  update: async (uuid, values) => {
    const formData = toFormData(values)
    formData.append('_method', 'PUT')
    const { data } = await apiClient.post(ENDPOINTS.GALLERY.update(uuid), formData)
    return data.data
  },

  destroy: async (uuid) => {
    const { data } = await apiClient.delete(ENDPOINTS.GALLERY.destroy(uuid))
    return data
  },

  restore: async (uuid) => {
    const { data } = await apiClient.post(ENDPOINTS.GALLERY.restore(uuid))
    return data.data
  },

  reorder: async (uuids) => {
    const { data } = await apiClient.post(ENDPOINTS.GALLERY.REORDER, { uuids })
    return data
  },
}
