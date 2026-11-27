import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link } from 'react-router-dom'
import { z } from 'zod'
import { KeyRound } from 'lucide-react'
import { Button, Card, Input } from '@/components/ui'
import { useAuth, useUpdateProfile } from '@/hooks/useAuth'
import { useToast } from '@/hooks/useToast'
import { applyApiErrors } from '@/utils/applyApiErrors'
import { useAccountBase } from '@/hooks/useAccountBase'
import { ROUTES } from '@/constants/routes'

const profileSchema = z.object({
  name: z.string().min(1, 'Name is required').max(255, 'Name is too long'),
  email: z.string().min(1, 'Email is required').email('Enter a valid email address'),
})

export function ProfilePage() {
  const accountBase = useAccountBase()
  const { user } = useAuth()
  const updateProfile = useUpdateProfile()
  const toast = useToast()

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isDirty },
  } = useForm({
    resolver: zodResolver(profileSchema),
    defaultValues: { name: '', email: '' },
  })

  // The user arrives from the session bootstrap, which may resolve after this
  // form first renders — refill defaults once it lands.
  useEffect(() => {
    if (user) reset({ name: user.name, email: user.email })
  }, [user, reset])

  const onSubmit = (values) => {
    updateProfile.mutate(values, {
      onSuccess: (updated) => {
        reset({ name: updated.name, email: updated.email })
        toast.success('Profile updated', 'Your changes have been saved.')
      },
      onError: (error) => {
        const message = applyApiErrors(error, setError)
        if (message) toast.error('Update failed', message)
      },
    })
  }

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-gray-900">Profile</h1>
        <p className="mt-1 text-sm text-gray-500">Manage your account details</p>
      </div>

      <Card>
        <form onSubmit={handleSubmit(onSubmit)} noValidate>
          <Card.Body className="space-y-4">
            <Input label="Name" error={errors.name?.message} {...register('name')} />
            <Input
              label="Email"
              type="email"
              error={errors.email?.message}
              {...register('email')}
            />
          </Card.Body>
          <Card.Footer className="flex justify-end">
            <Button type="submit" isLoading={updateProfile.isPending} disabled={!isDirty}>
              Save changes
            </Button>
          </Card.Footer>
        </form>
      </Card>

      <Card>
        <Card.Body className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <p className="text-sm font-medium text-gray-900">Password</p>
            <p className="text-sm text-gray-500">
              Change your password and sign out other devices.
            </p>
          </div>
          <Link
            to={accountBase + ROUTES.CHANGE_PASSWORD}
            className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-lg border border-gray-300 px-4 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50"
          >
            <KeyRound size={16} />
            Change password
          </Link>
        </Card.Body>
      </Card>
    </div>
  )
}
