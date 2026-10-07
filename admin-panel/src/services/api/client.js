import axios from 'axios'
import { env } from '@/config/env'
import { tokenStorage } from '@/services/auth/tokenStorage'
import { branchStorage } from '@/services/branch/branchStorage'

export const SESSION_EXPIRED_EVENT = 'admin:session-expired'

/** Must match ResolveBranchContext::HEADER on the backend. */
export const BRANCH_HEADER = 'X-Branch'

/**
 * Shared Axios instance. All feature-level API modules should import this
 * instead of calling axios directly, so base URL/headers/interceptors stay
 * centralized in one place.
 *
 * Deliberately no default `Content-Type: application/json` header. Axios
 * already sets that automatically for a plain object payload — but if it's
 * pre-set here, axios 1.19's transformRequest sees `FormData` + an existing
 * `application/json` content-type and JSON.stringifies the FormData instead
 * of sending it as multipart (a File object serializes to `{}`), silently
 * breaking every image upload through this client. Leave it unset and axios
 * picks the correct content-type per request body on its own.
 */
export const apiClient = axios.create({
  baseURL: env.apiUrl,
})

apiClient.interceptors.request.use((config) => {
  const token = tokenStorage.get()
  if (token) config.headers.Authorization = `Bearer ${token}`

  // The Super Admin's branch switcher (features/branch/branchSlice.js). No
  // header = "All branches". Read from storage rather than Redux for the same
  // no-import-cycle reason as the 401 handling below.
  const branchUuid = branchStorage.get()
  if (branchUuid && !config.headers[BRANCH_HEADER]) config.headers[BRANCH_HEADER] = branchUuid

  return config
})

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (env.isDev) {
      console.error('[API Error]', error.response?.status, error.response?.data ?? error.message)
    }

    // A 401 on any endpoint means the token is gone/expired/revoked server-side.
    // Broadcast it as a DOM event rather than importing the Redux store here —
    // that would create a client → store → client import cycle. SessionProvider
    // listens and handles the logout + redirect.
    if (error.response?.status === 401 && !isLoginRequest(error.config)) {
      tokenStorage.clear()
      window.dispatchEvent(new CustomEvent(SESSION_EXPIRED_EVENT))
    }

    return Promise.reject(error)
  },
)

/** A failed login is a bad password, not an expired session — don't fire the event. */
function isLoginRequest(config) {
  return Boolean(config?.url?.includes('/auth/login'))
}
