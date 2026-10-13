import { apiClient } from '@/services/api/client'
import { ENDPOINTS } from '@/services/api/endpoints'

export const appointmentsApi = {
  list: async (params = {}, config = {}) => {
    const { data } = await apiClient.get(ENDPOINTS.APPOINTMENTS.LIST, { ...config, params })
    return data
  },

  forCustomer: async (customerUuid, config = {}) => {
    const { data } = await apiClient.get(ENDPOINTS.CUSTOMERS.appointments(customerUuid), config)
    return data.data
  },

  calendar: async ({ year, month } = {}, config = {}) => {
    const { data } = await apiClient.get(ENDPOINTS.APPOINTMENTS.CALENDAR, { ...config, params: { year, month } })
    return data.data
  },

  book: async (values) => {
    const { data } = await apiClient.post(ENDPOINTS.APPOINTMENTS.LIST, values)
    return data.data
  },

  update: async (uuid, values) => {
    const { data } = await apiClient.put(ENDPOINTS.APPOINTMENTS.update(uuid), values)
    return data.data
  },

  approve: async (uuid) => {
    const { data } = await apiClient.post(ENDPOINTS.APPOINTMENTS.approve(uuid))
    return data.data
  },

  reject: async (uuid, reason) => {
    const { data } = await apiClient.post(ENDPOINTS.APPOINTMENTS.reject(uuid), { reason })
    return data.data
  },

  cancel: async (uuid, reason) => {
    const { data } = await apiClient.post(ENDPOINTS.APPOINTMENTS.cancel(uuid), { reason })
    return data.data
  },

  complete: async (uuid) => {
    const { data } = await apiClient.post(ENDPOINTS.APPOINTMENTS.complete(uuid))
    return data.data
  },

  assignStaff: async (uuid, staffUuid) => {
    const { data } = await apiClient.post(ENDPOINTS.APPOINTMENTS.assignStaff(uuid), { staff_uuid: staffUuid })
    return data.data
  },

  recordPayment: async (uuid, values) => {
    const { data } = await apiClient.post(ENDPOINTS.APPOINTMENTS.payment(uuid), values)
    return data.data
  },

  sendReminder: async (uuid) => {
    const { data } = await apiClient.post(ENDPOINTS.APPOINTMENTS.sendReminder(uuid))
    return data.data
  },

  markNoShow: async (uuid) => {
    const { data } = await apiClient.post(ENDPOINTS.APPOINTMENTS.noShow(uuid))
    return data.data
  },

  reschedule: async (uuid, scheduledAt) => {
    const { data } = await apiClient.post(ENDPOINTS.APPOINTMENTS.reschedule(uuid), { scheduled_at: scheduledAt })
    return data.data
  },

  destroy: async (uuid) => {
    const { data } = await apiClient.delete(ENDPOINTS.APPOINTMENTS.destroy(uuid))
    return data
  },

  availableSlots: async ({ staffUuid, serviceUuid, date }, config = {}) => {
    const { data } = await apiClient.get(ENDPOINTS.APPOINTMENTS.AVAILABLE_SLOTS, {
      ...config,
      params: { staff_uuid: staffUuid, service_uuid: serviceUuid, date },
    })
    return data.data
  },
}
