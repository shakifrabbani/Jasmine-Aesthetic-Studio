import { useDispatch, useSelector } from 'react-redux'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { authApi } from '@/services/api/auth'
import { setCredentials, setUser, logout as logoutAction } from '@/features/auth/authSlice'
import { ROUTES } from '@/constants/routes'

/** Reads the current auth state — no network calls. */
export function useAuth() {
  return useSelector((state) => state.auth)
}

export function useLogin() {
  const queryClient = useQueryClient()
  const dispatch = useDispatch()
  const navigate = useNavigate()

  return useMutation({
    mutationFn: authApi.login,
    onSuccess: (data) => {
      queryClient.clear()
      dispatch(setCredentials(data))
      navigate(ROUTES.DASHBOARD, { replace: true })
    },
  })
}

export function useLogout() {
  const dispatch = useDispatch()
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: authApi.logout,
    // Clears local session whether or not the server call succeeded — if the
    // token was already invalid server-side, the user still wants to be logged
    // out locally rather than stuck in a broken half-session.
    onSettled: () => {
      dispatch(logoutAction())
      queryClient.clear()
      navigate(ROUTES.LOGIN, { replace: true })
    },
  })
}

export function useForgotPassword() {
  return useMutation({ mutationFn: authApi.forgotPassword })
}

export function useResetPassword() {
  return useMutation({ mutationFn: authApi.resetPassword })
}

export function useUpdateProfile() {
  const dispatch = useDispatch()

  return useMutation({
    mutationFn: authApi.updateProfile,
    onSuccess: (user) => dispatch(setUser(user)),
  })
}

export function useChangePassword() {
  return useMutation({ mutationFn: authApi.changePassword })
}
