import { apiClient } from '@/services/api/client'
import { ENDPOINTS } from '@/services/api/endpoints'

export const mediaApi = {
  list: async (params = {}) => {
    const { data } = await apiClient.get(ENDPOINTS.MEDIA.LIST, { params })
    return data
  },

  trashed: async (params = {}) => {
    const { data } = await apiClient.get(ENDPOINTS.MEDIA.TRASHED, { params })
    return data
  },

  upload: async (file, folderUuid) => {
    const formData = new FormData()
    formData.append('file', file)
    if (folderUuid) formData.append('folder_uuid', folderUuid)
    const { data } = await apiClient.post(ENDPOINTS.MEDIA.LIST, formData)
    return data.data
  },

  uploadMultiple: async (files, folderUuid) => {
    const formData = new FormData()
    files.forEach((file) => formData.append('files[]', file))
    if (folderUuid) formData.append('folder_uuid', folderUuid)
    const { data } = await apiClient.post(ENDPOINTS.MEDIA.BULK_UPLOAD, formData)
    return data.data
  },

  // Rename/move only — no file involved, plain JSON. `folder_uuid` is
  // always sent (even as null) so the backend can tell "move to unfiled"
  // apart from "leave the folder untouched" — see UpdateMediaRequest.
  update: async (uuid, { name, folderUuid }) => {
    const { data } = await apiClient.put(ENDPOINTS.MEDIA.update(uuid), { name, folder_uuid: folderUuid ?? null })
    return data.data
  },

  destroy: async (uuid) => {
    const { data } = await apiClient.delete(ENDPOINTS.MEDIA.destroy(uuid))
    return data
  },

  restore: async (uuid) => {
    const { data } = await apiClient.post(ENDPOINTS.MEDIA.restore(uuid))
    return data.data
  },
}
