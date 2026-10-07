import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Lock, MapPin, Phone, Save } from 'lucide-react'
import { Button, Card, Input, Textarea, Checkbox, Alert, LoadingState } from '@/components/ui'
import { BusinessHoursEditor } from '@/components/branches/BusinessHoursEditor'
import { DEFAULT_BRANCH_HOURS } from '@/components/branches/businessHours'
import { useMyBranch, useUpdateMyBranch } from '@/hooks/useMyBranch'
import { useToast } from '@/hooks/useToast'
import { applyApiErrors } from '@/utils/applyApiErrors'

const optionalText = (max) => z.string().max(max).or(z.literal(''))

const schema = z.object({
  phone: optionalText(32),
  email: z.string().email('Enter a valid email').or(z.literal('')),
  city: optionalText(100),
  address: optionalText(255),
  map_url: z.string().url('Enter a full link, e.g. https://maps.google.com/…').or(z.literal('')),
  receipt_footer: optionalText(500),
  uses_custom_hours: z.boolean(),
})

const FIELDS = Object.keys(schema.shape)

function valuesFrom(branch) {
  return {
    phone: branch.phone ?? '',
    email: branch.email ?? '',
    city: branch.city ?? '',
    address: branch.address ?? '',
    map_url: branch.map_url ?? '',
    receipt_footer: branch.receipt_footer ?? '',
    uses_custom_hours: !branch.uses_default_hours,
  }
}

/**
 * The Branch Admin's own branch: how clients reach it (shown on the
 * website's "Our Branches" and on receipts), its opening hours (drive online
 * booking slots) and the receipt footer. Name, code and status stay with the
 * Super Admin.
 */
export function MyBranchPage() {
  const { data: branch, isLoading } = useMyBranch()
  const updateBranch = useUpdateMyBranch()
  const toast = useToast()
  const [hours, setHours] = useState(DEFAULT_BRANCH_HOURS)
  const [hoursErrors, setHoursErrors] = useState({})

  const {
    register,
    handleSubmit,
    setError,
    reset,
    watch,
    formState: { errors, isDirty },
  } = useForm({ resolver: zodResolver(schema), defaultValues: { ...valuesFrom({}), uses_custom_hours: false } })

  const usesCustomHours = watch('uses_custom_hours')

  useEffect(() => {
    if (!branch) return
    reset(valuesFrom(branch))
    setHours(branch.business_hours ?? DEFAULT_BRANCH_HOURS)
  }, [branch, reset])

  const onSubmit = ({ uses_custom_hours: usesCustom, ...values }) => {
    updateBranch.mutate(
      { ...values, business_hours: usesCustom ? hours : null },
      {
        onSuccess: () => {
          setHoursErrors({})
          toast.success('Branch details saved', 'The website and receipts show them straight away.')
        },
        onError: (error) => {
          const fieldErrors = error?.response?.data?.errors ?? {}
          setHoursErrors(
            Object.fromEntries(Object.entries(fieldErrors).filter(([key]) => key.startsWith('business_hours')).map(([key, messages]) => [key, messages[0]])),
          )
          const message = applyApiErrors(error, setError, [...FIELDS, ...Object.keys(fieldErrors)])
          if (message) toast.error('Save failed', message)
        },
      },
    )
  }

  if (isLoading || !branch) return <LoadingState />

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">{branch.name}</h1>
          <p className="mt-1 flex items-center gap-1.5 text-sm text-gray-500">
            <Lock size={13} /> Branch code {branch.code} · name and status are managed by the Super Admin
          </p>
        </div>
        <Button type="submit" leadingIcon={Save} isLoading={updateBranch.isPending} disabled={!isDirty && !usesCustomHours}>
          Save changes
        </Button>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <Card.Header>
            <Card.Title>Contact & location</Card.Title>
            <p className="mt-0.5 text-xs text-gray-500">Shown on the website&apos;s “Our Branches” section and on receipts.</p>
          </Card.Header>
          <Card.Body className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Input label="Phone" leadingIcon={Phone} placeholder="+92 3xx xxxxxxx" error={errors.phone?.message} {...register('phone')} />
              <Input label="Email" type="email" error={errors.email?.message} {...register('email')} />
            </div>
            <Input label="Address" leadingIcon={MapPin} error={errors.address?.message} {...register('address')} />
            <Input label="City" error={errors.city?.message} {...register('city')} />
            <Input label="Google Maps link" placeholder="https://maps.app.goo.gl/…" error={errors.map_url?.message} {...register('map_url')} />
            <Textarea label="Receipt footer" rows={3} helperText="Printed at the bottom of every receipt from this branch's till." error={errors.receipt_footer?.message} {...register('receipt_footer')} />
          </Card.Body>
        </Card>

        <Card>
          <Card.Header>
            <Card.Title>Opening hours</Card.Title>
            <p className="mt-0.5 text-xs text-gray-500">Online booking only offers times inside these hours.</p>
          </Card.Header>
          <Card.Body className="space-y-4">
            <Checkbox label="This branch has its own opening hours" {...register('uses_custom_hours')} />
            {usesCustomHours ? (
              <BusinessHoursEditor value={hours} onChange={setHours} errors={hoursErrors} />
            ) : (
              <Alert variant="info">Using the salon-wide hours set by the Super Admin.</Alert>
            )}
          </Card.Body>
        </Card>
      </div>
    </form>
  )
}
