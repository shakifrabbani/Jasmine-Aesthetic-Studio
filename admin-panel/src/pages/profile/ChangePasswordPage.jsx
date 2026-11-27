import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link, useNavigate } from 'react-router-dom'
import { z } from 'zod'
import { Lock } from 'lucide-react'
import { Button, Card, Input, Alert } from '@/components/ui'
import { useChangePassword } from '@/hooks/useAuth'
import { useToast } from '@/hooks/useToast'
import { applyApiErrors } from '@/utils/applyApiErrors'
import { useAccountBase } from '@/hooks/useAccountBase'
import { ROUTES } from '@/constants/routes'

const changePasswordSchema = z
  .object({
    current_password: z.string().min(1, 'Current password is required'),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .regex(/[a-z]/, 'Must contain a lowercase letter')
      .regex(/[A-Z]/, 'Must contain an uppercase letter')
      .regex(/[0-9]/, 'Must contain a number'),
    password_confirmation: z.string().min(1, 'Please confirm your new password'),
  })
  .refine((data) => data.password === data.password_confirmation, {
    message: 'Passwords do not match',
    path: ['password_confirmation'],
  })
  .refine((data) => data.password !== data.current_password, {
    message: 'New password must be different from your current one',
    path: ['password'],
  })

export function ChangePasswordPage() {
  const accountBase = useAccountBase()
  const changePassword = useChangePassword()
  const toast = useToast()
  const navigate = useNavigate()

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { current_password: '', password: '', password_confirmation: '' },
  })

  const onSubmit = (values) => {
    changePassword.mutate(values, {
      onSuccess: () => {
        toast.success('Password changed', 'Other devices have been signed out.')
        navigate(accountBase + ROUTES.PROFILE)
      },
      onError: (error) => {
        const message = applyApiErrors(error, setError)
        if (message) toast.error('Change failed', message)
      },
    })
  }

  return (
    <div className="max-w-lg space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-gray-900">Change password</h1>
        <p className="mt-1 text-sm text-gray-500">
          <Link to={accountBase + ROUTES.PROFILE} className="text-primary-hover hover:underline">
            Back to profile
          </Link>
        </p>
      </div>

      <Card>
        <form onSubmit={handleSubmit(onSubmit)} noValidate>
          <Card.Body className="space-y-4">
            <Alert variant="info">
              Changing your password signs you out everywhere except this device.
            </Alert>
            <Input
              label="Current password"
              type="password"
              autoComplete="current-password"
              leadingIcon={Lock}
              error={errors.current_password?.message}
              {...register('current_password')}
            />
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
          </Card.Body>
          <Card.Footer className="flex justify-end">
            <Button type="submit" isLoading={changePassword.isPending}>
              Change password
            </Button>
          </Card.Footer>
        </form>
      </Card>
    </div>
  )
}
