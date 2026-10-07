import { useCallback, useMemo, useState } from 'react'
import { ToastContext } from '@/components/ui/toast/ToastContext'
import { ToastContainer } from '@/components/ui/toast/ToastContainer'

const DEFAULT_DURATION = 4000

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])

  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id))
  }, [])

  const addToast = useCallback(
    (variant, title, description, duration = DEFAULT_DURATION) => {
      const id = crypto.randomUUID()
      setToasts((prev) => [...prev, { id, variant, title, description }])
      if (duration > 0) {
        setTimeout(() => removeToast(id), duration)
      }
      return id
    },
    [removeToast],
  )

  const value = useMemo(() => ({ addToast, removeToast }), [addToast, removeToast])

  return (
    <ToastContext.Provider value={value}>
      {children}
      <ToastContainer toasts={toasts} onDismiss={removeToast} />
    </ToastContext.Provider>
  )
}
