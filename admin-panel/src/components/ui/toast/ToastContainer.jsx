import { createPortal } from 'react-dom'
import { AnimatePresence } from 'framer-motion'
import { Toast } from '@/components/ui/toast/Toast'

export function ToastContainer({ toasts, onDismiss }) {
  return createPortal(
    <div className="pointer-events-none fixed right-4 top-4 z-[60] flex flex-col gap-2">
      <AnimatePresence>
        {toasts.map((toast) => (
          <div key={toast.id} className="pointer-events-auto">
            <Toast {...toast} onDismiss={() => onDismiss(toast.id)} />
          </div>
        ))}
      </AnimatePresence>
    </div>,
    document.body,
  )
}
