import { useContext, useMemo } from 'react'
import { ToastContext } from '@/components/ui/toast/ToastContext'

export function useToast() {
  const ctx = useContext(ToastContext)
  if (!ctx) throw new Error('useToast must be used within a ToastProvider')

  return useMemo(
    () => ({
      success: (title, description) => ctx.addToast('success', title, description),
      error: (title, description) => ctx.addToast('danger', title, description),
      warning: (title, description) => ctx.addToast('warning', title, description),
      info: (title, description) => ctx.addToast('info', title, description),
      dismiss: ctx.removeToast,
    }),
    [ctx],
  )
}
