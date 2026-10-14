import { apiClient } from './client'
import { loadBranchAppointments } from './branchAppointments'

const unwrap = (response) => response.data.data

/**
 * Every endpoint the till uses — selling services and deals, and running the
 * day's appointments. All of them (except login and the menu) run inside the
 * signed-in branch on the server. Everything else (invoices, expenses, team,
 * reports) is the Branch Admin's in the web admin panel, and the API refuses
 * it to a POS login.
 */
export const posApi = {
  // ---- Auth ----------------------------------------------------------------
  login: (credentials) => apiClient.post('/auth/login', { ...credentials, client: 'pos' }).then(unwrap),
  logout: () => apiClient.post('/auth/logout'),

  // ---- Till ----------------------------------------------------------------
  session: () => apiClient.get('/pos/session').then(unwrap),
  checkout: (payload) => apiClient.post('/pos/checkout', payload).then(unwrap),
  bookAppointment: (payload) => apiClient.post('/pos/appointments', payload).then(unwrap),
  checkoutAppointment: (uuid, payload) => apiClient.post(`/pos/appointments/${uuid}/checkout`, payload).then(unwrap),

  // ---- Menu ----------------------------------------------------------------
  // This branch's menu: salon items at its prices (minus any it hides) + its own items.
  services: (branchUuid) => apiClient.get('/public/services', { params: { branch: branchUuid } }).then(unwrap),
  // The admin's published categories, in menu order, with their pictures — the till's category tiles.
  categories: () => apiClient.get('/public/categories').then(unwrap),

  // ---- Branch records ------------------------------------------------------
  staff: () => apiClient.get('/staff', { params: { per_page: 100, 'filter[status]': 'active', sort_by: 'name', sort_dir: 'asc' } }).then((r) => r.data.data),
  appointments: (branchUuid, params, options) => loadBranchAppointments((...args) => apiClient.get(...args), branchUuid, params, options),
  appointmentAction: (uuid, action, payload) => apiClient.post(`/appointments/${uuid}/${action}`, payload).then(unwrap),
  findCustomers: (search) => apiClient.get('/customers', { params: { search, per_page: 5 } }).then((r) => r.data.data),
}
