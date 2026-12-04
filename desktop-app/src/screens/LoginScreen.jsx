import { useEffect, useState } from 'react'
import { Eye, EyeOff, Lock, Mail, MonitorSmartphone } from 'lucide-react'
import { useSession } from '../providers/SessionContext'
import { apiErrorMessage } from '../api/client'
import { BrandLogo, BrandName } from '../components/brand/BrandMark'
import { Button } from '../components/ui/Button'
import { TextField } from '../components/ui/Field'
import { platform } from '../lib/platform'
import { parseScope } from '../lib/scope'

/**
 * Sign-in for a branch till — done once. The till signs in with a POS login
 * its Branch Admin created (admin panel -> POS Logins), lands straight in
 * that branch and stays signed in until the login is switched off.
 *
 * Transactions a previous login took on this till and couldn't sync yet are
 * never dropped at sign-out: they are counted here, and sent as soon as a
 * POS login of their branch signs in.
 */
export function LoginScreen() {
  const { login, notice } = useSession()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [waiting, setWaiting] = useState(0)

  useEffect(() => {
    platform.outbox
      .waiting()
      .then((byScope) => setWaiting(Object.entries(byScope ?? {}).reduce((sum, [scope, n]) => sum + (parseScope(scope).thisBackend ? n.pending + n.rejected + n.blocked : 0), 0)))
      .catch(() => setWaiting(0))
  }, [])

  const submit = async (event) => {
    event.preventDefault()
    setError(null)
    if (!email.trim() || !password) {
      setError('Enter your email and password.')
      return
    }
    setIsSubmitting(true)
    try {
      await login({ email: email.trim(), password })
    } catch (err) {
      setError(apiErrorMessage(err, 'Sign-in failed. Please try again.'))
      setIsSubmitting(false)
    }
  }

  return (
    <div className="flex h-full">
      {/* Brand panel */}
      <div className="relative hidden w-[46%] flex-col justify-between overflow-hidden bg-linear-to-br from-primary via-primary-hover to-surface-dark p-14 text-white lg:flex">
        <div aria-hidden className="absolute -right-28 -top-28 h-96 w-96 rounded-full border border-gold/25" />
        <div aria-hidden className="absolute -right-12 -top-12 h-64 w-64 rounded-full border border-gold/15" />
        <div aria-hidden className="absolute -bottom-40 -left-20 h-[28rem] w-[28rem] rounded-full bg-black/15 blur-3xl" />

        <div className="relative flex items-center gap-5">
          <BrandLogo surface="dark" className="h-24 drop-shadow-[0_12px_30px_rgba(0,0,0,0.25)]" />
          <BrandName surface="dark" size="md" business="STUDIO & SKIN CLINIC" />
        </div>

        <div className="relative">
          <p className="inline-flex items-center gap-2 rounded-full border border-gold/40 bg-white/5 px-3 py-1 text-xs font-semibold uppercase tracking-widest text-gold">
            <MonitorSmartphone size={14} /> Branch POS
          </p>
          <h1 className="mt-5 font-display text-5xl font-semibold leading-tight">
            Every client,
            <br />
            every sale —
            <br />
            {/* The website's statement voice: Cormorant Garamond italic, in Lotus Gold. */}
            <span className="font-script text-6xl font-medium normal-case italic text-gold">one tap away.</span>
          </h1>
          <span aria-hidden className="mt-6 block h-px w-16 bg-gold" />
          <p className="mt-6 max-w-sm text-white/80">
            One till for the Aesthetic Studio and the Skin Clinic: bills, appointments and receipts.
          </p>
        </div>

        <p className="relative text-xs text-white/60">© {new Date().getFullYear()} Jasmine</p>
      </div>

      {/* Form */}
      <div className="flex flex-1 items-center justify-center bg-background px-8">
        <form onSubmit={submit} className="w-full max-w-sm" noValidate>
          <div className="mb-8 flex items-center gap-4 lg:hidden">
            <BrandLogo className="h-16" />
            <BrandName />
          </div>
          <h2 className="font-display text-3xl font-semibold text-neutral-900">Sign in to your branch</h2>
          <p className="mt-2 text-sm text-neutral-500">
            Use the <strong className="font-semibold text-neutral-700">POS login</strong> your branch admin created in the admin panel. You only need
            to do this once — the till stays signed in.
          </p>

          {notice && <p className="mt-6 rounded-xl bg-warning-tint px-4 py-3 text-sm text-warning">{notice}</p>}
          {waiting > 0 && (
            <p className="mt-4 rounded-xl bg-warning-tint px-4 py-3 text-sm text-warning" data-testid="waiting-to-sync">
              {waiting} transaction{waiting === 1 ? '' : 's'} taken on this till {waiting === 1 ? "isn't" : "aren't"} on the server yet. Sign in with a POS login of the same branch to send {waiting === 1 ? 'it' : 'them'}.
            </p>
          )}

          <div className="mt-8 space-y-4">
            <TextField
              label="Email"
              type="email"
              icon={Mail}
              autoComplete="username"
              // A till shows nothing else on this screen: the cashier types straight away.
              // eslint-disable-next-line jsx-a11y/no-autofocus
              autoFocus
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <div className="relative">
              <TextField
                label="Password"
                type={showPassword ? 'text' : 'password'}
                icon={Lock}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute bottom-0 right-1 flex h-11 w-10 items-center justify-center text-neutral-400 hover:text-neutral-700"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>
          </div>

          {error && <p className="mt-5 rounded-xl bg-error-tint px-4 py-3 text-sm text-error">{error}</p>}

          <Button type="submit" size="lg" className="mt-6 w-full" isLoading={isSubmitting}>
            Sign in
          </Button>
        </form>
      </div>
    </div>
  )
}
