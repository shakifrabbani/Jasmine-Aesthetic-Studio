import { forwardRef, useId } from 'react'

const controlClass =
  'h-11 w-full rounded-xl border bg-white px-3.5 text-sm text-neutral-900 placeholder:text-neutral-400 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 disabled:bg-neutral-100 disabled:text-neutral-400'

function Label({ htmlFor, children }) {
  return (
    <label htmlFor={htmlFor} className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-neutral-500">
      {children}
    </label>
  )
}

export const TextField = forwardRef(function TextField({ label, error, hint, icon: Icon, className = '', ...props }, ref) {
  const id = useId()
  return (
    <div className={className}>
      {label && <Label htmlFor={id}>{label}</Label>}
      <div className="relative">
        {Icon && <Icon size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-400" />}
        <input ref={ref} id={id} className={`${controlClass} ${Icon ? 'pl-10' : ''} ${error ? 'border-error' : 'border-neutral-200'}`} {...props} />
      </div>
      {error ? <p className="mt-1 text-xs text-error">{error}</p> : hint && <p className="mt-1 text-xs text-neutral-500">{hint}</p>}
    </div>
  )
})

export const SelectField = forwardRef(function SelectField({ label, error, options = [], placeholder, className = '', ...props }, ref) {
  const id = useId()
  return (
    <div className={className}>
      {label && <Label htmlFor={id}>{label}</Label>}
      <select ref={ref} id={id} className={`${controlClass} ${error ? 'border-error' : 'border-neutral-200'}`} {...props}>
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      {error && <p className="mt-1 text-xs text-error">{error}</p>}
    </div>
  )
})

export const TextArea = forwardRef(function TextArea({ label, className = '', ...props }, ref) {
  const id = useId()
  return (
    <div className={className}>
      {label && <Label htmlFor={id}>{label}</Label>}
      <textarea
        ref={ref}
        id={id}
        rows={2}
        className="w-full resize-none rounded-xl border border-neutral-200 bg-white px-3.5 py-2.5 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
        {...props}
      />
    </div>
  )
})
