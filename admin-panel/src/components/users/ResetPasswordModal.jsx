import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Copy, Wand2 } from 'lucide-react'
import { Button, Input, Modal } from '@/components/ui'
import { useResetUserPassword } from '@/hooks/useUsers'
import { useToast } from '@/hooks/useToast'
import { applyApiErrors } from '@/utils/applyApiErrors'
import { generatePassword, strongPassword } from '@/components/users/passwords'

const schema = z
  .object({ password: strongPassword, password_confirmation: z.string() })
  .refine((v) => v.password === v.password_confirmation, { path: ['password_confirmation'], message: 'Passwords do not match' })

/** Sets a new password for another account and signs it out everywhere. */
export function ResetPasswordModal({ user, onClose }) {
  const resetPassword = useResetUserPassword()
  const toast = useToast()
  const [generated, setGenerated] = useState(null)

  const {
    register,
    handleSubmit,
    setError,
    setValue,
    reset,
    formState: { errors },
  } = useForm({ resolver: zodResolver(schema), defaultValues: { password: '', password_confirmation: '' } })

  useEffect(() => {
    if (user) {
      reset({ password: '', password_confirmation: '' })
      setGenerated(null)
    }
  }, [user, reset])

  const fillGenerated = () => {
    const password = generatePassword()
    setValue('password', password, { shouldValidate: true })
    setValue('password_confirmation', password, { shouldValidate: true })
    setGenerated(password)
  }

  const onSubmit = (values) => {
    resetPassword.mutate(
      { uuid: user.uuid, values },
      {
        onSuccess: () => {
          toast.success('Password reset', `${user.name} has been signed out and must use the new password.`)
          onClose()
        },
        onError: (error) => {
          const message = applyApiErrors(error, setError, ['password', 'password_confirmation'])
          if (message) toast.error('Reset failed', message)
        },
      },
    )
  }

  return (
    <Modal
      isOpen={Boolean(user)}
      onClose={onClose}
      title={`Reset password — ${user?.name ?? ''}`}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={handleSubmit(onSubmit)} isLoading={resetPassword.isPending}>Reset password</Button>
        </div>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <p className="text-sm text-gray-600">
          The account will be signed out of the POS / admin panel on every device and must sign in again with the new password.
        </p>
        <div className="flex justify-end">
          <Button type="button" size="sm" variant="ghost" leadingIcon={Wand2} onClick={fillGenerated}>Generate strong password</Button>
        </div>
        <Input label="New password" type={generated ? 'text' : 'password'} autoComplete="new-password" error={errors.password?.message} {...register('password')} />
        <Input label="Confirm new password" type={generated ? 'text' : 'password'} autoComplete="new-password" error={errors.password_confirmation?.message} {...register('password_confirmation')} />
        {generated && (
          <div className="flex items-center justify-between gap-2 rounded-lg bg-primary-tint px-3 py-2">
            <code className="text-sm font-semibold text-primary-text">{generated}</code>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              leadingIcon={Copy}
              onClick={() => navigator.clipboard?.writeText(generated).then(() => toast.success('Copied'))}
            >
              Copy
            </Button>
          </div>
        )}
      </form>
    </Modal>
  )
}
