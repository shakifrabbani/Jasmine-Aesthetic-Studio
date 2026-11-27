import { CheckCircle2, AlertTriangle, XCircle, Info, X } from 'lucide-react'
import { motion } from 'framer-motion'
import { cn } from '@/utils/cn'

const VARIANTS = {
  success: { icon: CheckCircle2, classes: 'border-green-200 text-green-800', iconClasses: 'text-green-500' },
  warning: { icon: AlertTriangle, classes: 'border-amber-200 text-amber-800', iconClasses: 'text-amber-500' },
  danger: { icon: XCircle, classes: 'border-red-200 text-red-800', iconClasses: 'text-red-500' },
  info: { icon: Info, classes: 'border-primary-soft text-primary-hover', iconClasses: 'text-primary' },
}

export function Toast({ variant = 'info', title, description, onDismiss }) {
  const { icon: Icon, classes, iconClasses } = VARIANTS[variant]

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: -12, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, x: 40 }}
      transition={{ duration: 0.15 }}
      className={cn('flex w-80 max-w-[90vw] gap-3 rounded-xl border bg-white p-4 shadow-lg', classes)}
      role="status"
    >
      <Icon size={18} className={cn('mt-0.5 shrink-0', iconClasses)} />
      <div className="flex-1">
        {title && <p className="text-sm font-medium">{title}</p>}
        {description && <p className="mt-0.5 text-xs opacity-80">{description}</p>}
      </div>
      <button
        type="button"
        onClick={onDismiss}
        className="shrink-0 rounded-md p-1 opacity-60 hover:opacity-100"
        aria-label="Dismiss notification"
      >
        <X size={14} />
      </button>
    </motion.div>
  )
}
