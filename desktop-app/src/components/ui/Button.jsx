import { Loader2 } from 'lucide-react'

const VARIANTS = {
  primary: 'bg-primary text-white hover:bg-primary-hover shadow-md shadow-primary/25 disabled:shadow-none',
  dark: 'bg-sidebar text-white hover:bg-sidebar-hover',
  outline: 'border border-neutral-300 bg-white text-neutral-800 hover:bg-neutral-50',
  soft: 'bg-primary-tint text-primary-text hover:bg-primary-soft',
  ghost: 'text-neutral-600 hover:bg-neutral-100',
  danger: 'bg-error text-white hover:bg-red-800',
  success: 'bg-success text-white hover:bg-green-800',
}

const SIZES = {
  sm: 'h-9 px-3.5 text-sm gap-1.5 rounded-full',
  md: 'h-11 px-5 text-sm gap-2 rounded-full',
  lg: 'h-14 px-7 text-base gap-2 rounded-full',
  xl: 'h-16 px-8 text-lg gap-3 rounded-full',
}

export function Button({ variant = 'primary', size = 'md', icon: Icon, isLoading = false, className = '', children, disabled, ...props }) {
  return (
    <button
      type="button"
      disabled={disabled || isLoading}
      className={`inline-flex items-center justify-center whitespace-nowrap font-semibold transition-colors disabled:opacity-50 ${VARIANTS[variant]} ${SIZES[size]} ${className}`}
      {...props}
    >
      {isLoading ? <Loader2 size={18} className="animate-spin" /> : Icon && <Icon size={size === 'sm' ? 15 : 18} className="shrink-0" />}
      {children}
    </button>
  )
}
