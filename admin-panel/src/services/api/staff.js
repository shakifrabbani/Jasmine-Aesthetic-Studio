import { apiClient } from '@/services/api/client'
import { ENDPOINTS } from '@/services/api/endpoints'
import { toFormData } from '@/utils/toFormData'

export const staffApi = {
  list: async (params = {}) => {
    const { data } = await apiClient.get(ENDPOINTS.STAFF.LIST, { params })
    return data
  },

  show: async (uuid) => {
    const { data } = await apiClient.get(ENDPOINTS.STAFF.show(uuid))
    return data.data
  },

  create: async (values) => {
    const { data } = await apiClient.post(ENDPOINTS.STAFF.LIST, toFormData(values))
    return data.data
  },

  // See services.js's update() — same PHP $_FILES-on-PUT limitation applies here.
  update: async (uuid, values) => {
    const formData = toFormData(values)
    formData.append('_method', 'PUT')
    const { data } = await apiClient.post(ENDPOINTS.STAFF.update(uuid), formData)
    return data.data
  },

  destroy: async (uuid) => {
    const { data } = await apiClient.delete(ENDPOINTS.STAFF.destroy(uuid))
    return data
  },

  listAttendance: async (uuid) => {
    const { data } = await apiClient.get(ENDPOINTS.STAFF.attendance(uuid))
    return data.data
  },

  markAttendance: async (uuid, values) => {
    const { data } = await apiClient.post(ENDPOINTS.STAFF.attendance(uuid), values)
    return data.data
  },

  listLeaves: async (uuid) => {
    const { data } = await apiClient.get(ENDPOINTS.STAFF.leaves(uuid))
    return data.data
  },

  requestLeave: async (uuid, values) => {
    const { data } = await apiClient.post(ENDPOINTS.STAFF.leaves(uuid), values)
    return data.data
  },

  updateLeaveStatus: async (leaveUuid, status) => {
    const { data } = await apiClient.patch(ENDPOINTS.STAFF.leaveStatus(leaveUuid), { status })
    return data.data
  },

  cancelLeave: async (leaveUuid) => {
    const { data } = await apiClient.post(ENDPOINTS.STAFF.leaveCancel(leaveUuid))
    return data.data
  },

  syncServices: async (uuid, serviceUuids) => {
    const { data } = await apiClient.put(ENDPOINTS.STAFF.services(uuid), { service_uuids: serviceUuids })
    return data.data
  },

  getWorkingHours: async (uuid) => {
    const { data } = await apiClient.get(ENDPOINTS.STAFF.workingHours(uuid))
    return data.data
  },

  updateWorkingHours: async (uuid, hours) => {
    const { data } = await apiClient.put(ENDPOINTS.STAFF.workingHours(uuid), { hours })
    return data.data
  },
}
