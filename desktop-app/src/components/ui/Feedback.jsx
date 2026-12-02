import { useEffect } from 'react'
import { AlertTriangle, Inbox, Loader2, X } from 'lucide-react'

export function Spinner({ label }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 py-16 text-neutral-400">
      <Loader2 size={30} className="animate-spin text-primary" />
      {label && <p className="text-sm">{label}</p>}
    </div>
  )
}

export function EmptyState({ icon: Icon = Inbox, title, description, action }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-neutral-200 bg-white/60 px-6 py-14 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-primary-tint text-primary">
        <Icon size={22} />
      </span>
      <p className="mt-1 font-semibold text-neutral-800">{title}</p>
      {description && <p className="max-w-sm text-sm text-neutral-500">{description}</p>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  )
}

export function ErrorBanner({ children, onRetry }) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-error/20 bg-error-tint px-4 py-3 text-sm text-error">
      <AlertTriangle size={18} className="shrink-0" />
      <span className="flex-1">{children}</span>
      {onRetry && (
        <button type="button" onClick={onRetry} className="font-semibold underline">
          Retry
        </button>
      )}
    </div>
  )
}

const BADGE_TONES = {
  neutral: 'bg-neutral-100 text-neutral-600',
  pink: 'bg-primary-tint text-primary-text',
  green: 'bg-success-tint text-success',
  amber: 'bg-warning-tint text-warning',
  red: 'bg-error-tint text-error',
  blue: 'bg-blue-50 text-blue-700',
}

export function Badge({ tone = 'neutral', children, className = '' }) {
  return <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${BADGE_TONES[tone]} ${className}`}>{children}</span>
}

export function Modal({ isOpen, onClose, title, children, footer, width = 'max-w-lg' }) {
  useEffect(() => {
    if (!isOpen) return
    const onKey = (e) => e.key === 'Escape' && onClose?.()
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [isOpen, onClose])

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-6">
      {/* A click outside closes it; from the keyboard, Esc (above) or the Close button. */}
      <div aria-hidden="true" className="absolute inset-0 bg-brand-berry/50 backdrop-blur-[2px]" onClick={onClose} />
      <div role="dialog" aria-modal="true" className={`relative flex max-h-[90vh] w-full ${width} flex-col overflow-hidden rounded-2xl bg-white shadow-soft-lg`}>
        <div className="flex items-center justify-between border-b border-neutral-100 px-6 py-4">
          <h2 className="text-lg font-semibold">{title}</h2>
          <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700" aria-label="Close">
            <X size={18} />
          </button>
        </div>
        <div className="scrollbar-thin flex-1 overflow-y-auto px-6 py-5">{children}</div>
        {footer && <div className="border-t border-neutral-100 bg-neutral-50 px-6 py-4">{footer}</div>}
      </div>
    </div>
  )
}

/** A pill-style toggle group (payment method, discount mode, filters). */
export function Segmented({ options, value, onChange, size = 'md' }) {
  return (
    <div className="flex flex-wrap gap-1.5 rounded-xl bg-neutral-100 p-1">
      {options.map((option) => {
        const active = option.value === value
        return (
          <button
            key={option.value}
            type="button"
            onClick={() => onChange(option.value)}
            className={`flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg font-semibold transition-colors ${
              size === 'lg' ? 'h-11 px-3 text-sm' : 'h-9 px-3 text-xs'
            } ${active ? 'bg-white text-primary-text shadow-sm' : 'text-neutral-500 hover:text-neutral-800'}`}
          >
            {option.icon && <option.icon size={15} />}
            {option.label}
          </button>
        )
      })}
    </div>
  )
}
