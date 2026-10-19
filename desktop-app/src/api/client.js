import axios from 'axios'
import { env } from '../config/env'

export const SESSION_EXPIRED_EVENT = 'pos:session-expired'
/** Fired on every request: detail.reachable = did the server answer at all. */
export const NETWORK_EVENT = 'pos:network'

const announce = (reachable) => window.dispatchEvent(new CustomEvent(NETWORK_EVENT, { detail: { reachable } }))

/**
 * In-memory request credentials, set by SessionProvider. Kept out of React
 * state so the axios interceptor can read them synchronously.
 *
 * - token:        the signed-in account's Sanctum token
 * - branchHeader: only for a Super Admin operating a till — the branch they
 *                 picked. A Branch Admin never sends one; the backend pins
 *                 them to their own branch regardless.
 */
const credentials = { token: null, branchHeader: null }

export function setCredentials({ token = credentials.token, branchHeader = credentials.branchHeader } = {}) {
  credentials.token = token
  credentials.branchHeader = branchHeader
}

export function clearCredentials() {
  credentials.token = null
  credentials.branchHeader = null
}

export const apiClient = axios.create({
  baseURL: env.apiUrl,
  headers: { Accept: 'application/json' },
})

apiClient.interceptors.request.use((config) => {
  if (credentials.token) config.headers.Authorization = `Bearer ${credentials.token}`
  if (credentials.branchHeader) config.headers['X-Branch'] = credentials.branchHeader
  return config
})

apiClient.interceptors.response.use(
  (response) => {
    announce(true)
    return response
  },
  (error) => {
    // No reply at all = no connection (a cancelled request says nothing).
    if (!axios.isCancel(error)) announce(Boolean(error.response))
    const status = error.response?.status
    const isLogin = error.config?.url?.includes('/auth/login')

    // 401: the till's token was revoked — its POS login was switched off,
    // its password reset or the login deleted. 403 on the session check:
    // the login or branch is deactivated (the server says which). Either
    // way the till goes back to the sign-in screen.
    if (!isLogin && (status === 401 || (status === 403 && error.config?.url?.includes('/pos/session')))) {
      const message =
        status === 401
          ? 'This till was signed out — its POS login was switched off or its password changed. Ask your branch admin for the login.'
          : error.response?.data?.message
      window.dispatchEvent(new CustomEvent(SESSION_EXPIRED_EVENT, { detail: { message } }))
    }

    return Promise.reject(error)
  },
)

/** The API's human-readable message for a failed request. */
export function apiErrorMessage(error, fallback = 'Something went wrong. Please try again.') {
  const data = error?.response?.data
  const firstFieldError = data?.errors ? Object.values(data.errors)[0]?.[0] : null

  if (!error?.response) return 'Cannot reach the server. Check the internet connection and try again.'
  if (error.response.status === 429) return 'Too many attempts. Please wait a minute and try again.'

  return firstFieldError ?? data?.message ?? fallback
}
