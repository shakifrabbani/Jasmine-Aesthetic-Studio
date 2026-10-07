import { createSlice } from '@reduxjs/toolkit'
import { tokenStorage } from '@/services/auth/tokenStorage'

// A token whose stored expiry has already passed is treated as absent, so a
// returning user lands on /login instead of flashing the dashboard and then
// getting bounced by the first 401.
const hasValidToken = Boolean(tokenStorage.get()) && !tokenStorage.isExpired()

const initialState = {
  user: null,
  token: hasValidToken ? tokenStorage.get() : null,
  isAuthenticated: hasValidToken,
  // Distinguishes "app just booted, still validating the stored token" from
  // "definitely logged out" — ProtectedRoute waits on this before redirecting.
  isBootstrapping: hasValidToken,
}

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setCredentials(state, action) {
      const { user, token, expires_at: expiresAt } = action.payload
      state.user = user
      state.token = token
      state.isAuthenticated = true
      state.isBootstrapping = false
      tokenStorage.set(token, expiresAt)
    },

    setUser(state, action) {
      state.user = action.payload
      state.isAuthenticated = true
      state.isBootstrapping = false
    },

    setToken(state, action) {
      const { token, expires_at: expiresAt } = action.payload
      state.token = token
      tokenStorage.set(token, expiresAt)
    },

    bootstrapFinished(state) {
      state.isBootstrapping = false
    },

    logout(state) {
      state.user = null
      state.token = null
      state.isAuthenticated = false
      state.isBootstrapping = false
      tokenStorage.clear()
    },
  },
})

export const { setCredentials, setUser, setToken, bootstrapFinished, logout } = authSlice.actions
export default authSlice.reducer
