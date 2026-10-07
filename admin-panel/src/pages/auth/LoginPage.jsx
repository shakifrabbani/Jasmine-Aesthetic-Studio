import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link } from 'react-router-dom'
import { z } from 'zod'
import { Mail, Lock } from 'lucide-react'
import { AuthLayout } from '@/components/layout/AuthLayout'
import { Button, Input, Checkbox } from '@/components/ui'
import { useLogin } from '@/hooks/useAuth'
import { useToast } from '@/hooks/useToast'
import { applyApiErrors } from '@/utils/applyApiErrors'
import { ROUTES } from '@/constants/routes'

const loginSchema = z.object({
  email: z.string().min(1, 'Email is required').email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
  remember: z.boolean().optional(),
})

export function LoginPage() {
  const login = useLogin()
  const toast = useToast()

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '', remember: false },
  })

  const onSubmit = (values) => {
    // client: 'admin' — the Super Admin and Branch Admins sign in here; a
    // POS login gets a clear "use it in your branch's POS app" message.
    login.mutate({ ...values, client: 'admin' }, {
      onError: (error) => {
        const message = applyApiErrors(error, setError)
        if (message) toast.error('Login failed', message)
      },
    })
  }

  return (
    <AuthLayout
      title="Admin Panel"
      subtitle="Super Admins and Branch Admins sign in here"
      footer={
        <Link to={ROUTES.FORGOT_PASSWORD} className="text-primary-hover hover:underline">
          Forgot your password?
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
        <Input
          label="Password"
          type="password"
          autoComplete="current-password"
          leadingIcon={Lock}
          error={errors.password?.message}
          {...register('password')}
        />
        <Checkbox label="Remember me for 30 days" {...register('remember')} />
        <Button type="submit" className="w-full" isLoading={login.isPending}>
          Sign in
        </Button>
      </form>
    </AuthLayout>
  )
}
