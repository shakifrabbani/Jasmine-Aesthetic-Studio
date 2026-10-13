import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Lock, MapPin, Phone, Save } from 'lucide-react'
import { Button, Card, Input, Textarea, Checkbox, Alert, LoadingState } from '@/components/ui'
import { BusinessHoursEditor } from '@/components/branches/BusinessHoursEditor'
import { DEFAULT_BRANCH_HOURS } from '@/components/branches/businessHours'
import { useMyBranch, useUpdateMyBranch } from '@/hooks/useMyBranch'
import { useBranchDetail, useBranchOptions, useUpdateBranch } from '@/hooks/useBranches'
import { useRole } from '@/hooks/useRole'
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
 * A branch's details: how clients reach it (shown on the website's "Our
 * Branches" and on receipts), its opening hours (drive online booking slots)
 * and the receipt footer. A Branch Admin edits their own branch here (name,
 * code and status stay with the Super Admin); the Super Admin sees the same
 * page for whichever branch they've opened.
 */
export function MyBranchPage() {
  const { isSuperAdmin } = useRole()
  return isSuperAdmin ? <AllBranchDetails /> : <BranchDetails branchUuid={null} />
}

function AllBranchDetails() {
  const { data: branches = [], isLoading, isError } = useBranchOptions()
  const [selected, setSelected] = useState(null)
  if (isLoading) return <LoadingState />
  if (isError) return <Alert variant="danger">Could not load branches. Please refresh and try again.</Alert>
  return (
    <div className="space-y-6">
      <div><h1 className="text-2xl font-semibold text-gray-900">All Branch Details</h1><p className="mt-1 text-sm text-gray-500">Select any branch to view and edit its contact details and hours.</p></div>
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {branches.map((branch) => (
          <button key={branch.uuid} type="button" aria-pressed={selected === branch.uuid} onClick={() => setSelected(branch.uuid)} className={`rounded-xl border p-4 text-left ${selected === branch.uuid ? 'border-primary bg-primary-tint' : 'border-gray-200 bg-white'}`}>
            <p className="font-semibold">{branch.name}</p><p className="text-sm text-gray-500">{branch.code} | {branch.city || 'City not set'} | {branch.status}</p>
          </button>
        ))}
      </div>
      {!branches.length && <p className="text-sm text-gray-500">No branches have been created yet.</p>}
      {selected && <BranchDetails key={selected} branchUuid={selected} />}
    </div>
  )
}

/** `branchUuid` set = the Super Admin editing that branch; null = the Branch Admin's own (/my-branch). */
function BranchDetails({ branchUuid }) {
  const isSuperAdmin = Boolean(branchUuid)
  const own = useMyBranch({ enabled: !isSuperAdmin })
  const any = useBranchDetail(branchUuid)
  const { data: branch, isLoading } = isSuperAdmin ? any : own
  const updateOwn = useUpdateMyBranch()
  const updateAny = useUpdateBranch()
  const updateBranch = isSuperAdmin
    ? {
        isPending: updateAny.isPending,
        // The Super Admin's endpoint is the full branch edit, which requires the name — send it unchanged.
        mutate: (values, callbacks) => updateAny.mutate({ uuid: branchUuid, values: { ...values, name: branch.name } }, callbacks),
      }
    : updateOwn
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
        onSuccess: (saved) => {
          // Show what was actually stored (the API trims/normalises), and clear the dirty state.
          if (saved) {
            reset(valuesFrom(saved))
            setHours(saved.business_hours ?? DEFAULT_BRANCH_HOURS)
          }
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
            <Lock size={13} /> Branch code {branch.code} ·{' '}
            {isSuperAdmin ? 'rename or deactivate it under Branches' : 'name and status are managed by the Super Admin'}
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
