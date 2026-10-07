import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { posApi } from '../api/posApi'
import { SESSION_EXPIRED_EVENT, apiErrorMessage, clearCredentials, setCredentials } from '../api/client'
import { platform } from '../lib/platform'
import { SessionContext } from './SessionContext'

/**
 * Owns the till's sign-in lifecycle:
 *
 * - the till signs in ONCE with a POS login its Branch Admin created (admin
 *   panel -> POS Logins) and lands straight in that login's branch;
 * - the token never expires; it's kept OS-encrypted and verified against
 *   GET /pos/session on every start, so the till stays signed in across
 *   restarts;
 * - switching the POS login off, resetting its password or deleting it (or
 *   deactivating the branch) revokes the token: the next request gets a 401
 *   and the till returns to the sign-in screen with the server's reason.
 */
export function SessionProvider({ children }) {
  const [status, setStatus] = useState('booting')
  const [user, setUser] = useState(null)
  const [session, setSession] = useState(null)
  const [notice, setNotice] = useState(null)
  const stored = useRef(null) // { token, expiresAt }

  const signOutLocally = useCallback(async (message = null) => {
    clearCredentials()
    stored.current = null
    await platform.session.clear()
    setUser(null)
    setSession(null)
    setNotice(message)
    setStatus('signedOut')
  }, [])

  /** Loads /pos/session — the branch this POS login belongs to. */
  const enterTill = useCallback(async () => {
    setCredentials({ branchHeader: null })

    try {
      const data = await posApi.session()
      setSession(data)
      setUser(data.user)
      setStatus('ready')
    } catch (error) {
      await signOutLocally(apiErrorMessage(error, 'Your session could not be restored. Please sign in again.'))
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
      // Token already invalid server-side — still sign out locally.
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
      notice,
      login,
      logout,
    }),
    [status, user, session, notice, login, logout],
  )

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
}
