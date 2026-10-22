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
  // What a coupon takes off this bill (or appointment) — records nothing; checkout re-checks it.
  checkCoupon: (payload, config) => apiClient.post('/pos/coupons/check', payload, config).then(unwrap),
  bookAppointment: (payload) => apiClient.post('/pos/appointments', payload).then(unwrap),
  ping: () => apiClient.get('/ping', { timeout: 8000 }),

  // ---- Counter (Day Open → Counter Close) ----------------------------------
  // This computer's counter and its open session with live figures.
  counter: (deviceId) => apiClient.get('/pos/counter', { params: { device_id: deviceId } }).then(unwrap),
  openCounter: (payload) => apiClient.post('/pos/cash-sessions', payload).then(unwrap),
  counterSession: (uuid) => apiClient.get(`/pos/cash-sessions/${uuid}`).then(unwrap),
  cashMovement: (uuid, payload) => apiClient.post(`/pos/cash-sessions/${uuid}/movements`, payload).then(unwrap),
  closeCounter: (uuid, payload) => apiClient.post(`/pos/cash-sessions/${uuid}/close`, payload).then(unwrap),

  // ---- Bills still to be paid ----------------------------------------------
  outstanding: (search) => apiClient.get('/pos/invoices/outstanding', { params: { search: search || undefined } }).then(unwrap),
  collect: (invoiceUuid, payload) => apiClient.post(`/pos/invoices/${invoiceUuid}/payments`, payload).then(unwrap),
  checkoutAppointment: (uuid, payload) => apiClient.post(`/pos/appointments/${uuid}/checkout`, payload).then(unwrap),

  // ---- Menu ----------------------------------------------------------------
  // This branch's menu: salon items at its prices (minus any it hides) + its own items.
  services: (branchUuid) => apiClient.get('/public/services', { params: { branch: branchUuid } }).then(unwrap),
  // The admin's published categories, in menu order, with their pictures — the till's category tiles.
  categories: () => apiClient.get('/public/categories').then(unwrap),
  // This branch's products for sale, with how many are left on the shelf.
  products: () => apiClient.get('/pos/products').then(unwrap),

  // ---- Branch records ------------------------------------------------------
  staff: () => apiClient.get('/staff', { params: { per_page: 100, 'filter[status]': 'active', sort_by: 'name', sort_dir: 'asc' } }).then((r) => r.data.data),
  appointments: (branchUuid, params, options) => loadBranchAppointments((...args) => apiClient.get(...args), branchUuid, params, options),
  appointmentAction: (uuid, action, payload) => apiClient.post(`/appointments/${uuid}/${action}`, payload).then(unwrap),
  findCustomers: (search) => apiClient.get('/customers', { params: { search, per_page: 5 } }).then((r) => r.data.data),
}
