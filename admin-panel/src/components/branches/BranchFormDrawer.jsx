import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Lock } from 'lucide-react'
import { Drawer } from '@/components/ui/Drawer'
import { Button, Input, Select, Textarea, Checkbox } from '@/components/ui'
import { BusinessHoursEditor } from '@/components/branches/BusinessHoursEditor'
import { DEFAULT_BRANCH_HOURS } from '@/components/branches/businessHours'
import { useCreateBranch, useUpdateBranch } from '@/hooks/useBranches'
import { useToast } from '@/hooks/useToast'
import { applyApiErrors } from '@/utils/applyApiErrors'

const optionalText = (max) => z.string().max(max).or(z.literal(''))

const branchSchema = z.object({
  name: z.string().trim().min(1, 'Branch name is required').max(255),
  code: z
    .string()
    .trim()
    .min(2, 'At least 2 characters')
    .max(10, 'At most 10 characters')
    .regex(/^[A-Za-z0-9]+$/, 'Letters and numbers only'),
  phone: optionalText(32),
  email: z.string().email('Enter a valid email').or(z.literal('')),
  city: optionalText(100),
  address: optionalText(255),
  map_url: z.string().url('Enter a full link, e.g. https://maps.google.com/…').or(z.literal('')),
  receipt_footer: optionalText(500),
  status: z.enum(['active', 'inactive']),
  display_order: z.string().refine((v) => v === '' || (Number.isInteger(Number(v)) && Number(v) >= 0), 'Whole number, 0 or more'),
  uses_custom_hours: z.boolean(),
})

// Editing: the code input is disabled (fixed at creation), and RHF reports a
// disabled input as undefined — so it mustn't be validated there.
const editBranchSchema = branchSchema.extend({ code: z.string().optional() })

const FIELDS = Object.keys(branchSchema.shape)

const emptyValues = {
  name: '',
  code: '',
  phone: '',
  email: '',
  city: '',
  address: '',
  map_url: '',
  receipt_footer: 'Thank you for visiting! Follow us on Instagram for our latest nail art.',
  status: 'active',
  display_order: '0',
  uses_custom_hours: false,
}

function valuesFromBranch(branch) {
  return {
    name: branch.name ?? '',
    code: branch.code ?? '',
    phone: branch.phone ?? '',
    email: branch.email ?? '',
    city: branch.city ?? '',
    address: branch.address ?? '',
    map_url: branch.map_url ?? '',
    receipt_footer: branch.receipt_footer ?? '',
    status: branch.status ?? 'active',
    display_order: String(branch.display_order ?? 0),
    uses_custom_hours: !branch.uses_default_hours,
  }
}

const STATUS_OPTIONS = [
  { value: 'active', label: 'Active — taking bookings, POS enabled' },
  { value: 'inactive', label: 'Inactive — hidden from website, POS locked' },
]

export function BranchFormDrawer({ isOpen, onClose, branch }) {
  const isEditing = Boolean(branch)
  const createBranch = useCreateBranch()
  const updateBranch = useUpdateBranch()
  const toast = useToast()
  const [hours, setHours] = useState(DEFAULT_BRANCH_HOURS)
  const [hoursErrors, setHoursErrors] = useState({})

  const {
    register,
    handleSubmit,
    setError,
    reset,
    watch,
    formState: { errors },
  } = useForm({ resolver: zodResolver(isEditing ? editBranchSchema : branchSchema), defaultValues: emptyValues })

  const usesCustomHours = watch('uses_custom_hours')

  useEffect(() => {
    if (!isOpen) return
    reset(branch ? valuesFromBranch(branch) : emptyValues)
    setHours(branch?.business_hours ?? DEFAULT_BRANCH_HOURS)
    setHoursErrors({})
  }, [isOpen, branch, reset])

  const isPending = createBranch.isPending || updateBranch.isPending

  const onSubmit = ({ uses_custom_hours: usesCustom, ...values }) => {
    const payload = {
      ...values,
      code: values.code?.toUpperCase(),
      display_order: values.display_order === '' ? 0 : Number(values.display_order),
      // Empty = "use the salon-wide hours from Website Settings".
      business_hours: usesCustom ? hours : null,
    }

    const onError = (error) => {
      const fieldErrors = error?.response?.data?.errors ?? {}
      setHoursErrors(
        Object.fromEntries(Object.entries(fieldErrors).filter(([key]) => key.startsWith('business_hours')).map(([key, messages]) => [key, messages[0]])),
      )
      const message = applyApiErrors(error, setError, [...FIELDS, ...Object.keys(fieldErrors).filter((key) => key.startsWith('business_hours'))])
      if (message) toast.error(isEditing ? 'Update failed' : 'Create failed', message)
    }

    if (isEditing) {
      updateBranch.mutate(
        { uuid: branch.uuid, values: payload },
        {
          onSuccess: () => {
            toast.success('Branch updated', `"${values.name}" has been saved.`)
            onClose()
          },
          onError,
        },
      )
    } else {
      createBranch.mutate(payload, {
        onSuccess: (created) => {
          toast.success('Branch created', `"${created.name}" (${created.code}) is ready. Add a Branch Admin to manage it.`)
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
      size="lg"
      title={isEditing ? `Edit ${branch.name}` : 'New Branch'}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose} disabled={isPending}>Cancel</Button>
          <Button onClick={handleSubmit(onSubmit)} isLoading={isPending}>{isEditing ? 'Save changes' : 'Create branch'}</Button>
        </div>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6" noValidate>
        <section className="space-y-4">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-gray-400">Branch</h3>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <Input label="Branch name" placeholder="e.g. Gulberg Branch" error={errors.name?.message} {...register('name')} />
            </div>
            <Input
              label="Branch code"
              placeholder="GUL"
              disabled={isEditing}
              trailingIcon={isEditing ? Lock : undefined}
              className="uppercase"
              error={errors.code?.message}
              helperText={isEditing ? 'Fixed — it prefixes this branch’s invoice numbers.' : 'Prefixes invoice numbers (GUL-2026-00001). Can’t be changed later.'}
              {...register('code')}
            />
          </div>
          {!isEditing && (
            <Select label="Status" options={STATUS_OPTIONS} error={errors.status?.message} {...register('status')} />
          )}
        </section>

        <section className="space-y-4">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-gray-400">Contact & location</h3>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Phone" placeholder="+92 3xx xxxxxxx" error={errors.phone?.message} {...register('phone')} />
            <Input label="Email" type="email" error={errors.email?.message} {...register('email')} />
            <Input label="City" placeholder="Lahore" error={errors.city?.message} {...register('city')} />
            <Input label="Display order" type="number" min="0" helperText="Lower shows first on the website." error={errors.display_order?.message} {...register('display_order')} />
          </div>
          <Input label="Address" error={errors.address?.message} {...register('address')} />
          <Input label="Google Maps link" placeholder="https://maps.app.goo.gl/…" error={errors.map_url?.message} {...register('map_url')} />
        </section>

        <section className="space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-gray-400">Opening hours</h3>
          <Checkbox label="This branch has its own opening hours" {...register('uses_custom_hours')} />
          {usesCustomHours ? (
            <BusinessHoursEditor value={hours} onChange={setHours} errors={hoursErrors} />
          ) : (
            <p className="rounded-lg bg-gray-50 px-3 py-2 text-xs text-gray-500">
              Uses the salon-wide hours from Website Settings. Online bookings are only accepted within opening hours.
            </p>
          )}
        </section>

        <section className="space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-gray-400">POS receipt</h3>
          <Textarea
            label="Receipt footer"
            rows={2}
            helperText="Printed at the bottom of this branch's POS receipts."
            error={errors.receipt_footer?.message}
            {...register('receipt_footer')}
          />
        </section>
      </form>
    </Drawer>
  )
}
