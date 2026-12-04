import { apiClient } from './client'

const unwrap = (response) => response.data.data

/**
 * The skin clinic's side of the till (/clinic/*), for a POS login the Super
 * Admin has allowed the clinic. The server lets such a login bill, find and
 * add patients and run the day's appointments, and nothing medical. Always
 * online: the clinic keeps no offline copy.
 */
export const clinicApi = {
  // The price list: active treatments (with how each is priced), packages and products.
  lookup: (resource, params) => apiClient.get(`/clinic/lookup/${resource}`, { params }).then(unwrap),
  findPatients: (search) => apiClient.get('/clinic/lookup/patients', { params: { search } }).then(unwrap),
  addPatient: (values) => apiClient.post('/clinic/patients', values).then(unwrap),

  createInvoice: (payload) => apiClient.post('/clinic/invoices', payload).then(unwrap),
  // The doctor's prescribed medicines this patient hasn't all been given yet.
  medicinesDue: (patientUuid) => apiClient.get(`/clinic/patients/${patientUuid}/medicines-due`).then(unwrap),
  payInvoice: (uuid, payload) => apiClient.post(`/clinic/invoices/${uuid}/payments`, payload).then(unwrap),
  invoice: (uuid) => apiClient.get(`/clinic/invoices/${uuid}`).then(unwrap),
  invoices: (params) => apiClient.get('/clinic/invoices', { params: { per_page: 50, ...params } }).then((r) => r.data),

  appointments: (date) => apiClient.get('/clinic/appointments', { params: { from: date, to: date, per_page: 100 } }).then((r) => r.data.data),
  // Every request still waiting to be confirmed, from `from` on (the website books days ahead), earliest first.
  waitingRequests: (from) =>
    apiClient
      .get('/clinic/appointments', { params: { from, 'filter[status]': 'pending', per_page: 100 } })
      .then((r) => [...r.data.data].sort((a, b) => a.scheduled_at.localeCompare(b.scheduled_at))),
  // An update carries the whole appointment; only its status changes here.
  setAppointmentStatus: (row, status) =>
    apiClient
      .put(`/clinic/appointments/${row.uuid}`, {
        patient_uuid: row.patient?.uuid,
        staff_uuid: row.staff?.uuid ?? null,
        treatment_uuid: row.treatment?.uuid ?? null,
        type: row.type,
        scheduled_at: row.scheduled_at,
        duration_minutes: row.duration_minutes,
        notes: row.notes,
        status,
      })
      .then(unwrap),
}
