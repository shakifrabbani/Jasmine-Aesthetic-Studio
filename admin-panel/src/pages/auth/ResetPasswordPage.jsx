import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { z } from 'zod'
import { Lock } from 'lucide-react'
import { AuthLayout } from '@/components/layout/AuthLayout'
import { Button, Input, Alert } from '@/components/ui'
import { useResetPassword } from '@/hooks/useAuth'
import { useToast } from '@/hooks/useToast'
import { applyApiErrors } from '@/utils/applyApiErrors'
import { ROUTES } from '@/constants/routes'

// Mirrors the backend's Password::min(8)->mixedCase()->numbers() rule, so the
// user gets the same verdict client-side instead of a round-trip rejection.
const resetSchema = z
  .object({
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .regex(/[a-z]/, 'Must contain a lowercase letter')
      .regex(/[A-Z]/, 'Must contain an uppercase letter')
      .regex(/[0-9]/, 'Must contain a number'),
    password_confirmation: z.string().min(1, 'Please confirm your password'),
  })
  .refine((data) => data.password === data.password_confirmation, {
    message: 'Passwords do not match',
    path: ['password_confirmation'],
  })

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const resetPassword = useResetPassword()
  const toast = useToast()

  const token = searchParams.get('token')
  const email = searchParams.get('email')

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(resetSchema),
    defaultValues: { password: '', password_confirmation: '' },
  })

  const onSubmit = (values) => {
    resetPassword.mutate(
      { ...values, token, email },
      {
        onSuccess: () => {
          toast.success('Password reset', 'You can now sign in with your new password.')
          navigate(ROUTES.LOGIN, { replace: true })
        },
        onError: (error) => {
          const message = applyApiErrors(error, setError)
          if (message) toast.error('Reset failed', message)
        },
      },
    )
  }

  if (!token || !email) {
    return (
      <AuthLayout
        title="Invalid reset link"
        footer={
          <Link to={ROUTES.FORGOT_PASSWORD} className="text-primary-hover hover:underline">
            Request a new link
          </Link>
        }
      >
        <Alert variant="danger" title="This link is missing information">
          Open the reset link directly from your email, or request a new one.
        </Alert>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout
      title="Set a new password"
      subtitle={`Resetting the password for ${email}`}
      footer={
        <Link to={ROUTES.LOGIN} className="text-primary-hover hover:underline">
          Back to sign in
        </Link>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        {/* The token error comes back keyed to `email`, which has no visible
            input here — surface it explicitly so an expired link isn't silent. */}
        {errors.email && (
          <Alert variant="danger" title="This reset link is no longer valid">
            {errors.email.message}
          </Alert>
        )}
        <Input
          label="New password"
          type="password"
          autoComplete="new-password"
          leadingIcon={Lock}
          error={errors.password?.message}
          {...register('password')}
        />
        <Input
          label="Confirm new password"
          type="password"
          autoComplete="new-password"
          leadingIcon={Lock}
          error={errors.password_confirmation?.message}
          {...register('password_confirmation')}
        />
        <Button type="submit" className="w-full" isLoading={resetPassword.isPending}>
          Reset password
        </Button>
      </form>
    </AuthLayout>
  )
}
