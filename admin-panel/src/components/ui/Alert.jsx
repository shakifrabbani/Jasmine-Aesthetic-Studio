import { CheckCircle2, AlertTriangle, XCircle, Info, X } from 'lucide-react'
import { cn } from '@/utils/cn'

const VARIANTS = {
  success: { icon: CheckCircle2, classes: 'bg-green-50 text-green-800 border-green-200' },
  warning: { icon: AlertTriangle, classes: 'bg-amber-50 text-amber-800 border-amber-200' },
  danger: { icon: XCircle, classes: 'bg-red-50 text-red-800 border-red-200' },
  info: { icon: Info, classes: 'bg-primary-tint text-primary-hover border-primary-soft' },
}

export function Alert({ variant = 'info', title, children, onDismiss, className, ...props }) {
  const { icon: Icon, classes } = VARIANTS[variant]

  return (
    <div className={cn('flex gap-3 rounded-lg border p-4 text-sm', classes, className)} role="alert" {...props}>
      <Icon size={18} className="mt-0.5 shrink-0" />
      <div className="flex-1">
        {title && <p className="font-medium">{title}</p>}
        {children && <div className={cn(title && 'mt-1', 'text-sm opacity-90')}>{children}</div>}
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          className="shrink-0 rounded-md p-1 opacity-70 hover:opacity-100"
          aria-label="Dismiss"
        >
          <X size={16} />
        </button>
      )}
    </div>
  )
}
