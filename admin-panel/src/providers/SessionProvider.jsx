import { useEffect, useRef } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useDispatch, useSelector } from 'react-redux'
import { authApi } from '@/services/api/auth'
import { SESSION_EXPIRED_EVENT } from '@/services/api/client'
import { tokenStorage } from '@/services/auth/tokenStorage'
import { setUser, setToken, bootstrapFinished, logout } from '@/features/auth/authSlice'
import { ADMIN_PANEL_ROLES } from '@/constants/roles'

// Refresh this long before the token actually expires, so a slow request or
// a briefly-asleep laptop doesn't land the user on an already-dead token.
const REFRESH_LEAD_MS = 5 * 60 * 1000
// setTimeout stores its delay in a signed 32-bit int; anything larger fires
// immediately. Remember-me tokens (30 days) blow past that, so long waits are
// chunked into ~24h hops until the real deadline is in range.
const MAX_TIMEOUT_MS = 24 * 60 * 60 * 1000

/**
 * Owns everything about a session's lifetime after login:
 * - on boot, validates a stored token against the API before trusting it
 * - schedules a refresh shortly before expiry (sliding session)
 * - reacts to a 401 from anywhere in the app by logging out
 */
export function SessionProvider({ children }) {
  const dispatch = useDispatch()
  const queryClient = useQueryClient()
  const { isAuthenticated, isBootstrapping } = useSelector((state) => state.auth)
  const refreshTimerRef = useRef(null)

  // Boot: a token in localStorage only proves the *browser* has one — it may
  // have been revoked server-side (logout elsewhere, password change). Verify
  // before showing the app.
  useEffect(() => {
    if (!isBootstrapping) return

    let cancelled = false

    authApi
      .me()
      .then((user) => {
        if (cancelled) return
        // Super Admins and Branch Admins only. The backend already refuses
        // POS logins here; this also drops a session whose role changed
        // since the token was issued.
        if (!ADMIN_PANEL_ROLES.includes(user.role)) {
          queryClient.clear()
          dispatch(logout())
          return
        }
        dispatch(setUser(user))
      })
      .catch(() => {
        // A 401 already cleared storage via the axios interceptor; anything
        // else (network down) shouldn't strand the user on a blank screen.
        if (!cancelled) dispatch(bootstrapFinished())
      })

    return () => {
      cancelled = true
    }
  }, [isBootstrapping, dispatch, queryClient])

  // Sliding session: re-arm a refresh whenever the expiry moves.
  useEffect(() => {
    if (!isAuthenticated) return

    const scheduleRefresh = () => {
      clearTimeout(refreshTimerRef.current)

      const msLeft = tokenStorage.msUntilExpiry()
      if (msLeft === null) return

      const target = Math.max(msLeft - REFRESH_LEAD_MS, 0)
      const delay = Math.min(target, MAX_TIMEOUT_MS)

      refreshTimerRef.current = setTimeout(() => {
        // Still far out — this was just a chunked hop, not the real deadline.
        if (target > MAX_TIMEOUT_MS) {
          scheduleRefresh()
          return
        }

        authApi
          .refresh()
          .then((data) => {
            dispatch(setToken(data))
            scheduleRefresh()
          })
          .catch(() => {
            // Refresh failing means the session is genuinely over.
            queryClient.clear()
            dispatch(logout())
          })
      }, delay)
    }

    scheduleRefresh()

    return () => clearTimeout(refreshTimerRef.current)
  }, [isAuthenticated, dispatch, queryClient])

  // Any 401 anywhere in the app ends the session.
  useEffect(() => {
    const handleExpired = () => {
      queryClient.clear()
      dispatch(logout())
    }

    window.addEventListener(SESSION_EXPIRED_EVENT, handleExpired)
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, handleExpired)
  }, [dispatch, queryClient])

  return children
}
