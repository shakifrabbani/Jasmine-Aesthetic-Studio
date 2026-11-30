import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { posApi } from '../api/posApi'
import { SESSION_EXPIRED_EVENT, apiErrorMessage, clearCredentials, setCredentials } from '../api/client'
import { platform } from '../lib/platform'
import { offlineAllowed } from '../lib/scope'
import { SessionContext } from './SessionContext'

const DEFAULT_AUTH_HOURS = 72

/**
 * Owns the till's sign-in lifecycle:
 *
 * - the till signs in ONCE with a POS login its Branch Admin created (admin
 *   panel -> POS Logins) and lands straight in that login's branch;
 * - the token never expires; it's kept OS-encrypted with the last session
 *   the server confirmed, and verified against GET /pos/session on every
 *   start, so the till stays signed in across restarts;
 * - no connection: the till keeps working on that confirmed session for up
 *   to `offline.auth_hours` (set on the server) since the server last
 *   confirmed it. Past that it locks until it can reach the server — the
 *   token, the bills on the tabs and the unsynced sales are all kept;
 * - switching the POS login off, resetting its password or deleting it (or
 *   deactivating the branch) revokes the token: the next request gets a 401
 *   and the till returns to the sign-in screen with the server's reason.
 */
export function SessionProvider({ children }) {
  const [status, setStatus] = useState('booting') // booting | signedOut | ready | locked
  const [user, setUser] = useState(null)
  const [session, setSession] = useState(null)
  const [verifiedAt, setVerifiedAt] = useState(null)
  const [notice, setNotice] = useState(null)
  const stored = useRef(null) // { token, expiresAt, user, payload, verifiedAt }

  const signOutLocally = useCallback(async (message = null) => {
    clearCredentials()
    stored.current = null
    await platform.session.clear()
    setUser(null)
    setSession(null)
    setVerifiedAt(null)
    setNotice(message)
    setStatus('signedOut')
  }, [])

  /** Loads /pos/session — the branch this POS login belongs to — or carries on offline on the last confirmed one. */
  const enterTill = useCallback(async () => {
    setCredentials({ branchHeader: null })

    try {
      const data = await posApi.session()
      const at = new Date().toISOString()
      stored.current = { ...stored.current, user: data.user, payload: data, verifiedAt: at }
      await platform.session.set(stored.current)
      setSession(data)
      setUser(data.user)
      setVerifiedAt(at)
      setNotice(null)
      setStatus('ready')
    } catch (error) {
      const code = error?.response?.status
      const unreachable = !error?.response || code >= 500 || code === 429
      if (!unreachable) {
        await signOutLocally(apiErrorMessage(error, 'Your session could not be restored. Please sign in again.'))
        return
      }

      const cached = stored.current?.payload
      if (cached && offlineAllowed(stored.current.verifiedAt, cached.offline?.auth_hours ?? DEFAULT_AUTH_HOURS)) {
        setSession(cached)
        setUser(cached.user)
        setVerifiedAt(stored.current.verifiedAt)
        setStatus('ready')
        return
      }

      setSession(cached ?? null)
      setUser(cached?.user ?? stored.current?.user ?? null)
      setNotice(
        cached
          ? `This till can't reach the server and hasn't been confirmed for over ${cached.offline?.auth_hours ?? DEFAULT_AUTH_HOURS} hours. Connect it to the internet to carry on — the bills and unsynced sales are kept.`
          : apiErrorMessage(error),
      )
      setStatus('locked')
    }
  }, [signOutLocally])

  // ---- Boot ----------------------------------------------------------------
  useEffect(() => {
    let cancelled = false

    ;(async () => {
      const saved = await platform.session.get()
      const expired = saved?.expiresAt && new Date(saved.expiresAt).getTime() <= Date.now()

      if (!saved?.token || expired) {
        if (saved) await platform.session.clear()
        if (!cancelled) setStatus('signedOut')
        return
      }

      stored.current = saved
      setCredentials({ token: saved.token })
      setUser(saved.user ?? null)
      if (!cancelled) await enterTill()
    })()

    return () => {
      cancelled = true
    }
  }, [enterTill])

  // ---- Any 401 / deactivation ends the session -------------------------------
  useEffect(() => {
    const handle = (event) => {
      signOutLocally(event.detail?.message ?? 'Your session has ended. Please sign in again.')
    }
    window.addEventListener(SESSION_EXPIRED_EVENT, handle)
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, handle)
  }, [signOutLocally])

  // ---- Offline too long: lock (checked every minute) -------------------------
  useEffect(() => {
    if (status !== 'ready' || !session) return undefined
    const check = () => {
      if (!offlineAllowed(verifiedAt, session.offline?.auth_hours ?? DEFAULT_AUTH_HOURS)) enterTill()
    }
    const id = setInterval(check, 60_000)
    return () => clearInterval(id)
  }, [status, session, verifiedAt, enterTill])

  // ---- Actions ---------------------------------------------------------------
  const login = useCallback(
    async ({ email, password }) => {
      const data = await posApi.login({ email, password })
      stored.current = { token: data.token, expiresAt: data.expires_at, user: data.user }
      setCredentials({ token: data.token, branchHeader: null })
      await platform.session.set(stored.current)
      setNotice(null)
      setUser(data.user)
      await enterTill()
    },
    [enterTill],
  )

  const logout = useCallback(async () => {
    try {
      await posApi.logout()
    } catch {
      // Token already invalid server-side (or no connection) — still sign out locally.
    }
    await signOutLocally(null)
  }, [signOutLocally])

  const value = useMemo(
    () => ({
      status,
      user,
      branch: session?.branch ?? null,
      settings: session?.settings ?? null,
      paymentMethods: session?.payment_methods ?? [],
      // The skin clinic's details when this POS login may bill it too, else null.
      clinic: session?.clinic ?? null,
      tabLimit: Math.max(1, Number(session?.tabs?.limit) || 3),
      authHours: session?.offline?.auth_hours ?? DEFAULT_AUTH_HOURS,
      verifiedAt,
      notice,
      login,
      logout,
      // Re-confirm with the server (the connection came back).
      revalidate: enterTill,
    }),
    [status, user, session, verifiedAt, notice, login, logout, enterTill],
  )

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
}
