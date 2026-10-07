import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link } from 'react-router-dom'
import { z } from 'zod'
import { Mail, CheckCircle2 } from 'lucide-react'
import { AuthLayout } from '@/components/layout/AuthLayout'
import { Button, Input } from '@/components/ui'
import { useForgotPassword } from '@/hooks/useAuth'
import { useToast } from '@/hooks/useToast'
import { applyApiErrors } from '@/utils/applyApiErrors'
import { ROUTES } from '@/constants/routes'

const forgotSchema = z.object({
  email: z.string().min(1, 'Email is required').email('Enter a valid email address'),
})

export function ForgotPasswordPage() {
  const forgotPassword = useForgotPassword()
  const toast = useToast()

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm({ resolver: zodResolver(forgotSchema), defaultValues: { email: '' } })

  const onSubmit = (values) => {
    forgotPassword.mutate(values, {
      onError: (error) => {
        const message = applyApiErrors(error, setError)
        if (message) toast.error('Request failed', message)
      },
    })
  }

  // The API returns the same response whether or not the email exists, so the
  // confirmation is deliberately non-committal about whether an account matched.
  if (forgotPassword.isSuccess) {
    return (
      <AuthLayout
        title="Check your email"
        subtitle="If an account with that email exists, we've sent a password reset link."
        footer={
          <Link to={ROUTES.LOGIN} className="text-primary-hover hover:underline">
            Back to sign in
          </Link>
        }
      >
        <div className="flex items-center gap-3 rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-800">
          <CheckCircle2 size={18} className="shrink-0" />
          <span>The link expires in 60 minutes.</span>
        </div>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout
      title="Forgot password"
      subtitle="Enter your email and we'll send you a reset link"
      footer={
        <Link to={ROUTES.LOGIN} className="text-primary-hover hover:underline">
          Back to sign in
        </Link>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <Input
          label="Email"
          type="email"
          autoComplete="email"
          leadingIcon={Mail}
          error={errors.email?.message}
          {...register('email')}
        />
        <Button type="submit" className="w-full" isLoading={forgotPassword.isPending}>
          Send reset link
        </Button>
      </form>
    </AuthLayout>
  )
}
