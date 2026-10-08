import { BrandLogo } from '@/components/brand/BrandMark'

export function AuthLayout({ title, subtitle, children, footer }) {
  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-gradient-to-br from-white via-primary-tint to-brand-blush px-4 py-10">
      {/* Soft ribbon-style blooms, echoing the brand artwork. */}
      <div aria-hidden className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-primary/15 blur-3xl" />
      <div aria-hidden className="pointer-events-none absolute -bottom-32 -right-20 h-80 w-80 rounded-full bg-primary/20 blur-3xl" />

      <div className="relative w-full max-w-sm">
        <div className="mb-5 flex justify-center">
          <BrandLogo className="h-36 w-36 drop-shadow-[0_10px_24px_rgba(230,0,126,0.18)]" />
        </div>
        <div className="rounded-2xl border border-primary/10 bg-white p-6 shadow-xl shadow-primary/10 sm:p-8">
          <h1 className="font-display text-2xl font-semibold text-gray-900">{title}</h1>
          {subtitle && <p className="mt-1 text-sm text-gray-500">{subtitle}</p>}
          <div className="mt-6">{children}</div>
        </div>
        {footer && <div className="mt-4 text-center text-sm text-gray-500">{footer}</div>}
      </div>
    </div>
  )
}
