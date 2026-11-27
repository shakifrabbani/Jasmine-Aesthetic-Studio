import lotusPattern from '@/assets/clinic/lotus-pattern.svg'
import { BrandLockup, BrandLogo, BrandName } from '@/components/brand/BrandMark'

/**
 * Sign-in / password pages. Large screens: the crimson brand panel with the
 * gold logo and lotus pattern, as the clinic's, beside the form.
 * Smaller screens: the form card alone, under the crimson symbol and wordmark.
 */
export function AuthLayout({ title, subtitle, children, footer }) {
  return (
    <div className="bg-clinic-canvas flex min-h-screen">
      {/* Brand panel */}
      <aside className="relative hidden w-[44%] max-w-2xl flex-col justify-between overflow-hidden bg-linear-to-br from-[#7e0f1b] to-[#45080f] p-12 text-white lg:flex">
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-55"
          style={{ backgroundImage: `url("${lotusPattern}")` }}
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -top-28 -right-28 h-96 w-96 rounded-full border border-white/10"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -top-12 -right-12 h-64 w-64 rounded-full border border-white/10"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -bottom-40 -left-24 h-[28rem] w-[28rem] rounded-full bg-black/15 blur-3xl"
        />

        <p className="text-clinic-gold relative text-[11px] font-semibold tracking-[0.3em] uppercase">
          Admin Panel
        </p>

        <div className="relative flex flex-col items-center text-center">
          <BrandLockup className="w-80" />
          <span aria-hidden className="mt-8 flex items-center gap-3">
            <span className="bg-clinic-gold h-px w-16" />
            <span className="bg-clinic-gold h-2 w-2 rotate-45" />
            <span className="bg-clinic-gold h-px w-16" />
          </span>
          <p className="mt-6 max-w-sm text-sm leading-relaxed text-white/75">
            Appointments, billing, staff and every branch — managed in one place.
          </p>
        </div>

        <p className="relative text-xs text-white/55">
          © {new Date().getFullYear()} Jasmine Aesthetic Studio
        </p>
      </aside>

      {/* Form */}
      <main className="flex flex-1 items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-sm">
          <div className="mb-8 flex flex-col items-center lg:hidden">
            <BrandLogo className="h-20" />
            <BrandName align="center" className="mt-4" />
          </div>
          <div className="border-clinic-line rounded-2xl border bg-white p-6 shadow-[0_10px_40px_rgba(69,8,15,0.08)] sm:p-8">
            <h1 className="font-display text-2xl font-semibold text-gray-900">{title}</h1>
            {subtitle && <p className="mt-1 text-sm text-gray-500">{subtitle}</p>}
            <div className="mt-6">{children}</div>
          </div>
          {footer && <div className="mt-5 text-center text-sm text-gray-500">{footer}</div>}
        </div>
      </main>
    </div>
  )
}
