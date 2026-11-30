const TOKEN_KEY = 'admin_access_token'
const EXPIRY_KEY = 'admin_token_expires_at'

/**
 * The one place that knows how the session is persisted. Everything else
 * (axios interceptor, Redux slice, session hooks) goes through this, so
 * switching storage later is a change here rather than a grep across the app.
 */
export const tokenStorage = {
  get: () => localStorage.getItem(TOKEN_KEY),

  getExpiry: () => {
    const raw = localStorage.getItem(EXPIRY_KEY)
    return raw ? new Date(raw) : null
  },

  set: (token, expiresAt) => {
    localStorage.setItem(TOKEN_KEY, token)
    if (expiresAt) localStorage.setItem(EXPIRY_KEY, expiresAt)
  },

  clear: () => {
    localStorage.removeItem(TOKEN_KEY)
    localStorage.removeItem(EXPIRY_KEY)
    // What the signed-in account may see in the clinic (hooks/useClinic.js)
    // leaves with the session, so a shared computer keeps nothing of it.
    Object.keys(localStorage)
      .filter((key) => key.startsWith('jasmine-clinic-access:'))
      .forEach((key) => localStorage.removeItem(key))
  },

  /** True when a token exists but its expiry has already passed. */
  isExpired: () => {
    const raw = localStorage.getItem(EXPIRY_KEY)
    if (!raw) return false
    return new Date(raw).getTime() <= Date.now()
  },

  /** Milliseconds until expiry; null when there's no stored expiry. */
  msUntilExpiry: () => {
    const raw = localStorage.getItem(EXPIRY_KEY)
    if (!raw) return null
    return new Date(raw).getTime() - Date.now()
  },
}

export { TOKEN_KEY }
