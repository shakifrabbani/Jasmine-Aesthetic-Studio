import { useState } from 'react'
import { Eye, EyeOff, Lock, Mail, MonitorSmartphone } from 'lucide-react'
import { useSession } from '../providers/SessionContext'
import { apiErrorMessage } from '../api/client'
import { BrandMark } from '../components/brand/BrandMark'
import { Button } from '../components/ui/Button'
import { TextField } from '../components/ui/Field'

/**
 * Sign-in for a branch till — done once. The till signs in with a POS login
 * its Branch Admin created (admin panel -> POS Logins), lands straight in
 * that branch and stays signed in until the login is switched off.
 */
export function LoginScreen() {
  const { login, notice } = useSession()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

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
      <div className="relative hidden w-[46%] flex-col justify-between overflow-hidden bg-gradient-to-br from-primary via-[#d4006f] to-brand-berry p-14 text-white lg:flex">
        <div aria-hidden className="absolute -right-24 -top-24 h-96 w-96 rounded-full border-[28px] border-white/10" />
        <div aria-hidden className="absolute -bottom-40 -left-20 h-[28rem] w-[28rem] rounded-full bg-white/10 blur-2xl" />

        <div className="relative flex items-center gap-3">
          <BrandMark className="h-12 w-12 ring-2 ring-white/40 rounded-2xl" />
          <div className="leading-tight">
            <p className="font-display text-2xl font-semibold">Trending Nail Bar</p>
            <p className="text-xs uppercase tracking-[0.3em] text-white/70">by Layb&apos;s</p>
          </div>
        </div>

        <div className="relative">
          <p className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold uppercase tracking-widest">
            <MonitorSmartphone size={14} /> Branch POS
          </p>
          <h1 className="mt-5 font-display text-5xl font-semibold leading-tight">
            Every set,
            <br />
            every sale —
            <br />
            <span className="text-brand-blush">one tap away.</span>
          </h1>
          <p className="mt-5 max-w-sm text-white/80">
            Ring up services and deals, check out appointments, track the day&apos;s takings and your team&apos;s attendance — for your branch.
          </p>
        </div>

        <p className="relative text-xs text-white/60">© {new Date().getFullYear()} Trending Nail Bar by Layb&apos;s</p>
      </div>

      {/* Form */}
      <div className="flex flex-1 items-center justify-center bg-background px-8">
        <form onSubmit={submit} className="w-full max-w-sm" noValidate>
          <div className="mb-8 lg:hidden">
            <BrandMark className="h-12 w-12" />
          </div>
          <h2 className="font-display text-3xl font-semibold text-neutral-900">Sign in to your branch</h2>
          <p className="mt-2 text-sm text-neutral-500">
            Use the <strong className="font-semibold text-neutral-700">POS login</strong> your branch admin created in the admin panel. You only need
            to do this once — the till stays signed in.
          </p>

          {notice && <p className="mt-6 rounded-xl bg-warning-tint px-4 py-3 text-sm text-warning">{notice}</p>}

          <div className="mt-8 space-y-4">
            <TextField
              label="Email"
              type="email"
              icon={Mail}
              autoComplete="username"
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
