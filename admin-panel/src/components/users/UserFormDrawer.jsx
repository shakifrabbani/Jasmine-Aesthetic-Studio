import { useEffect, useMemo, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Copy, KeyRound, Mail, Phone, Wand2 } from 'lucide-react'
import { Drawer } from '@/components/ui/Drawer'
import { Button, Input, Select, Checkbox, Alert } from '@/components/ui'
import { useCreateUser, useUpdateUser } from '@/hooks/useUsers'
import { useBranchFocus } from '@/hooks/useBranches'
import { useAuth } from '@/hooks/useAuth'
import { useRole } from '@/hooks/useRole'
import { useToast } from '@/hooks/useToast'
import { applyApiErrors } from '@/utils/applyApiErrors'
import { generatePassword, strongPassword } from '@/components/users/passwords'

const ROLE_OPTIONS = [
  { value: 'branch_admin', label: 'Branch Admin — manages one branch in this admin panel' },
  { value: 'super_admin', label: 'Super Admin — every branch, the website and the catalogue' },
]

const BRANCH_ROLES = ['branch_admin', 'pos_user']

const baseShape = {
  name: z.string().trim().min(1, 'Name is required').max(255),
  email: z.string().trim().min(1, 'Email is required').email('Enter a valid email'),
  phone: z.string().max(32).or(z.literal('')),
  role: z.enum(['branch_admin', 'super_admin', 'pos_user']),
  branch_uuid: z.string(),
  is_active: z.boolean(),
  // A POS login that may also bill the skin clinic (the Super Admin decides).
  pos_clinic: z.boolean().optional(),
  // Billing tabs a POS login may hold at once; '' = the system default.
  pos_tab_limit: z
    .string()
    .trim()
    .regex(/^\d*$/, 'Enter a whole number')
    .refine((v) => v === '' || Number(v) >= 1, 'At least 1 bill'),
}

/**
 * The branch is asked for only when the person filling the form chooses it
 * (the Super Admin). A Branch Admin's POS logins always go to their own
 * branch — the API sets it.
 */
function buildSchemas(asksForBranch) {
  const requireBranch = (schema) =>
    schema.refine((v) => !asksForBranch || !BRANCH_ROLES.includes(v.role ?? '') || v.branch_uuid !== '', {
      path: ['branch_uuid'],
      message: 'Choose the branch this account belongs to',
    })

  return {
    create: requireBranch(
      z
        .object({ ...baseShape, password: strongPassword, password_confirmation: z.string() })
        .refine((v) => v.password === v.password_confirmation, { path: ['password_confirmation'], message: 'Passwords do not match' }),
    ),
    // Role and active-state inputs are disabled when editing yourself, and RHF
    // reports disabled inputs as undefined — so they're optional here and fall
    // back to the stored values in onSubmit.
    edit: requireBranch(z.object({ ...baseShape, role: baseShape.role.optional(), is_active: baseShape.is_active.optional() })),
  }
}

const FIELDS = [...Object.keys(baseShape), 'password', 'password_confirmation', 'user']

function emptyValues(defaultBranchUuid, mode) {
  return {
    name: '',
    email: '',
    phone: '',
    role: mode === 'pos' ? 'pos_user' : 'branch_admin',
    branch_uuid: defaultBranchUuid ?? '',
    is_active: true,
    pos_clinic: false,
    pos_tab_limit: '',
    password: '',
    password_confirmation: '',
  }
}

function valuesFromUser(user) {
  return {
    name: user.name ?? '',
    email: user.email ?? '',
    phone: user.phone ?? '',
    role: user.role,
    branch_uuid: user.branch?.uuid ?? '',
    is_active: Boolean(user.is_active),
    pos_clinic: Boolean(user.pos_clinic),
    pos_tab_limit: user.pos_tab_limit != null ? String(user.pos_tab_limit) : '',
  }
}

/**
 * mode="admin" (Super Admin): admin accounts — Branch Admins and Super Admins.
 * mode="pos": POS logins for a branch's desktop till — role fixed; the Super
 * Admin picks the branch, a Branch Admin's go to their own branch.
 */
export function UserFormDrawer({ isOpen, onClose, user, defaultBranchUuid, mode = 'admin' }) {
  const isEditing = Boolean(user)
  const isPos = mode === 'pos'
  const { user: me } = useAuth()
  const { isSuperAdmin } = useRole()
  const schemas = useMemo(() => buildSchemas(isSuperAdmin), [isSuperAdmin])
  const isSelf = isEditing && me?.uuid === user.uuid
  const createUser = useCreateUser()
  const updateUser = useUpdateUser()
  const { branchSelectOptions } = useBranchFocus()
  const toast = useToast()
  const [generated, setGenerated] = useState(null)

  const {
    register,
    handleSubmit,
    setError,
    setValue,
    reset,
    watch,
    formState: { errors },
  } = useForm({ resolver: zodResolver(isEditing ? schemas.edit : schemas.create), defaultValues: emptyValues(defaultBranchUuid, mode) })

  const role = watch('role')

  useEffect(() => {
    if (!isOpen) return
    reset(user ? valuesFromUser(user) : emptyValues(defaultBranchUuid, mode))
    setGenerated(null)
  }, [isOpen, user, defaultBranchUuid, mode, reset])

  const fillGenerated = () => {
    const password = generatePassword()
    setValue('password', password, { shouldValidate: true })
    setValue('password_confirmation', password, { shouldValidate: true })
    setGenerated(password)
  }

  const copyGenerated = async () => {
    try {
      await navigator.clipboard.writeText(generated)
      toast.success('Copied', 'Password copied to the clipboard.')
    } catch {
      toast.error('Copy failed', 'Select the password and copy it manually.')
    }
  }

  const isPending = createUser.isPending || updateUser.isPending

  const onSubmit = (values) => {
    const role = values.role ?? user?.role
    const payload = {
      ...values,
      role,
      is_active: values.is_active ?? user?.is_active ?? true,
      branch_uuid: BRANCH_ROLES.includes(role) && isSuperAdmin ? values.branch_uuid : null,
      pos_clinic: role === 'pos_user' && isSuperAdmin ? Boolean(values.pos_clinic) : undefined,
      pos_tab_limit: role === 'pos_user' ? (values.pos_tab_limit === '' ? null : Number(values.pos_tab_limit)) : undefined,
    }
    const onError = (error) => {
      const message = applyApiErrors(error, setError, FIELDS.filter((field) => field !== 'user'))
      if (message) toast.error(isEditing ? 'Update failed' : 'Create failed', message)
    }

    if (isEditing) {
      updateUser.mutate(
        { uuid: user.uuid, values: payload },
        {
          onSuccess: () => {
            toast.success('Account updated', `${values.name}'s account has been saved.`)
            onClose()
          },
          onError,
        },
      )
    } else {
      createUser.mutate(payload, {
        onSuccess: (created) => {
          toast.success(
            'Account created',
            created.role === 'pos_user'
              ? `Sign the ${created.branch?.name ?? 'branch'} till in once with ${created.email} — it stays signed in.`
              : `${created.name} can now sign in to this admin panel.`,
          )
          onClose()
        },
        onError,
      })
    }
  }

  return (
    <Drawer
      isOpen={isOpen}
      onClose={onClose}
      title={isEditing ? `Edit ${user.name}` : isPos ? 'New POS Login' : 'New Account'}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose} disabled={isPending}>Cancel</Button>
          <Button onClick={handleSubmit(onSubmit)} isLoading={isPending}>{isEditing ? 'Save changes' : 'Create account'}</Button>
        </div>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
        {isEditing && (
          <Alert variant="info">
            {isPos
              ? 'Switching this login off (or moving it to another branch) signs its till out straight away.'
              : 'Changing the role, branch or active status signs this account out of every device, so the new access applies straight away.'}
          </Alert>
        )}

        <Input
          label={isPos ? 'Login name' : 'Full name'}
          placeholder={isPos ? 'e.g. Front Desk Till' : undefined}
          error={errors.name?.message}
          {...register('name')}
        />
        <Input
          label="Email (sign-in username)"
          type="email"
          leadingIcon={Mail}
          helperText={isPos ? 'Typed once into the POS app on the branch computer.' : undefined}
          error={errors.email?.message}
          {...register('email')}
        />
        <Input label="Phone" leadingIcon={Phone} error={errors.phone?.message} {...register('phone')} />

        {!isPos && <Select label="Role" options={ROLE_OPTIONS} disabled={isSelf} error={errors.role?.message} {...register('role')} />}

        {BRANCH_ROLES.includes(role) && isSuperAdmin && (
          <Select
            label="Branch"
            placeholder="Select a branch…"
            options={branchSelectOptions}
            helperText={isPos ? 'This till will only ever see this branch.' : 'They will only ever see and manage this branch.'}
            error={errors.branch_uuid?.message}
            {...register('branch_uuid')}
          />
        )}

        {role === 'pos_user' && isSuperAdmin && (
          <div className="rounded-xl border border-gray-200 p-4">
            <Checkbox label="Skin Clinic: this till may also bill the clinic" {...register('pos_clinic')} />
            <p className="mt-1.5 text-xs text-gray-500">The app then shows Studio and Skin Clinic side by side. It can bill, add patients and run the day&apos;s appointments; medical records stay closed to it.</p>
          </div>
        )}

        {role === 'pos_user' && (
          <Input
            label="Bills open at once (billing tabs)"
            type="number"
            min="1"
            inputMode="numeric"
            placeholder={`Default (${user?.pos_tab_limit_effective && user?.pos_tab_limit == null ? user.pos_tab_limit_effective : 3})`}
            helperText="How many clients' bills this till login can keep open side by side. Leave empty for the default. The cashier can't change it."
            error={errors.pos_tab_limit?.message}
            {...register('pos_tab_limit')}
          />
        )}

        {isEditing ? (
          <Checkbox label={isPos ? 'Login is active (the till can be used)' : 'Account is active (can sign in)'} disabled={isSelf} {...register('is_active')} />
        ) : (
          <div className="space-y-3 rounded-xl border border-gray-200 p-4">
            <div className="flex items-center justify-between">
              <p className="flex items-center gap-2 text-sm font-medium text-gray-700"><KeyRound size={15} /> Password</p>
              <Button type="button" size="sm" variant="ghost" leadingIcon={Wand2} onClick={fillGenerated}>Generate</Button>
            </div>
            <Input label="Password" type={generated ? 'text' : 'password'} autoComplete="new-password" error={errors.password?.message} {...register('password')} />
            <Input label="Confirm password" type={generated ? 'text' : 'password'} autoComplete="new-password" error={errors.password_confirmation?.message} {...register('password_confirmation')} />
            {generated && (
              <div className="flex items-center justify-between gap-2 rounded-lg bg-primary-tint px-3 py-2">
                <code className="text-sm font-semibold text-primary-text">{generated}</code>
                <Button type="button" size="sm" variant="ghost" leadingIcon={Copy} onClick={copyGenerated}>Copy</Button>
              </div>
            )}
            <p className="text-xs text-gray-500">At least 8 characters with upper- and lowercase letters and a number. {isPos ? 'Enter it once on the branch computer.' : 'Share it with the admin securely.'}</p>
          </div>
        )}
        {errors.user?.message && <p className="text-sm text-red-600">{errors.user.message}</p>}
      </form>
    </Drawer>
  )
}
