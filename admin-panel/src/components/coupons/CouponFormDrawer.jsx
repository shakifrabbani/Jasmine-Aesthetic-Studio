import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Drawer } from '@/components/ui/Drawer'
import { Button, Input, Select } from '@/components/ui'
import { useCreateCoupon, useUpdateCoupon } from '@/hooks/useCoupons'
import { useBranchOptions } from '@/hooks/useBranches'
import { useRole } from '@/hooks/useRole'
import { useServicesList } from '@/hooks/useServices'
import { useToast } from '@/hooks/useToast'
import { applyApiErrors } from '@/utils/applyApiErrors'

const LOOKUP_PARAMS = { per_page: 100 }

const DISCOUNT_TYPE_OPTIONS = [
  { value: 'percentage', label: 'Percentage' },
  { value: 'fixed', label: 'Fixed Amount' },
]

const STATUS_OPTIONS = [
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' },
]

const numericOptional = (message) => z.string().refine((v) => v === '' || (!isNaN(Number(v)) && Number(v) >= 0), message)
const integerOptional = (message) => z.string().refine((v) => v === '' || (Number.isInteger(Number(v)) && Number(v) >= 1), message)

const couponSchema = z
  .object({
    code: z
      .string()
      .trim()
      .min(1, 'Code is required')
      .max(50)
      .regex(/^[A-Za-z0-9_-]+$/, 'Letters, numbers, hyphens, and underscores only'),
    name: z.string().trim().max(120),
    discount_type: z.enum(['percentage', 'fixed']),
    discount_value: z.string().min(1, 'Discount value is required').refine((v) => !isNaN(Number(v)) && Number(v) > 0, 'Enter an amount above zero'),
    min_amount: numericOptional('Enter a valid amount'),
    max_discount: numericOptional('Enter a valid amount'),
    starts_at: z.string(),
    expires_at: z.string(),
    usage_limit: integerOptional('Enter a whole number'),
    per_customer_limit: integerOptional('Enter a whole number'),
    status: z.enum(['active', 'inactive']),
  })
  .refine((data) => !data.starts_at || !data.expires_at || new Date(data.expires_at) > new Date(data.starts_at), {
    message: 'Expiry date must be after the start date',
    path: ['expires_at'],
  })
  .refine((data) => data.discount_type !== 'percentage' || Number(data.discount_value) <= 100, {
    message: 'A percentage discount cannot exceed 100',
    path: ['discount_value'],
  })

const emptyValues = {
  code: '',
  name: '',
  discount_type: 'percentage',
  discount_value: '',
  min_amount: '',
  max_discount: '',
  starts_at: '',
  expires_at: '',
  usage_limit: '',
  per_customer_limit: '',
  status: 'active',
}

// <input type="datetime-local"> takes "YYYY-MM-DDTHH:mm" — the API's ISO
// string is salon time with its offset, so its first 16 characters are it.
const toDatetimeLocal = (isoString) => (isoString ? isoString.slice(0, 16) : '')

function valuesFromCoupon(coupon) {
  return {
    code: coupon.code,
    name: coupon.name ?? '',
    discount_type: coupon.discount_type,
    discount_value: String(coupon.discount_value),
    min_amount: coupon.min_amount !== null ? String(coupon.min_amount) : '',
    max_discount: coupon.max_discount !== null ? String(coupon.max_discount) : '',
    starts_at: toDatetimeLocal(coupon.starts_at),
    expires_at: toDatetimeLocal(coupon.expires_at),
    usage_limit: coupon.usage_limit !== null ? String(coupon.usage_limit) : '',
    per_customer_limit: coupon.per_customer_limit !== null ? String(coupon.per_customer_limit) : '',
    status: coupon.status,
  }
}

export function CouponFormDrawer({ isOpen, onClose, coupon }) {
  const isEditing = Boolean(coupon)

  const createCoupon = useCreateCoupon()
  const updateCoupon = useUpdateCoupon()
  const { data: servicesPage } = useServicesList(LOOKUP_PARAMS)
  const { data: branches = [] } = useBranchOptions()
  // A Branch Admin's coupon always belongs to (and works only at) their branch — the API sets it.
  const { isSuperAdmin } = useRole()
  const toast = useToast()

  const [selectedServiceUuids, setSelectedServiceUuids] = useState([])
  const [selectedBranchUuids, setSelectedBranchUuids] = useState([])

  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors },
  } = useForm({ resolver: zodResolver(couponSchema), defaultValues: emptyValues })

  useEffect(() => {
    if (!isOpen) return
    reset(coupon ? valuesFromCoupon(coupon) : emptyValues)
    setSelectedServiceUuids((coupon?.applicable_services ?? []).map((s) => s.uuid))
    setSelectedBranchUuids((coupon?.branches ?? []).map((b) => b.uuid))
  }, [isOpen, coupon, reset])

  const isPending = createCoupon.isPending || updateCoupon.isPending

  const toggleService = (uuid) => {
    setSelectedServiceUuids((prev) => (prev.includes(uuid) ? prev.filter((id) => id !== uuid) : [...prev, uuid]))
  }

  const toggleBranch = (uuid) => {
    setSelectedBranchUuids((prev) => (prev.includes(uuid) ? prev.filter((id) => id !== uuid) : [...prev, uuid]))
  }

  const onSubmit = (values) => {
    const payload = {
      ...values,
      code: values.code.toUpperCase(),
      name: values.name || null,
      starts_at: values.starts_at || null,
      expires_at: values.expires_at || null,
      service_uuids: selectedServiceUuids,
      ...(isSuperAdmin ? { branch_uuids: selectedBranchUuids } : {}),
    }

    const onError = (error) => {
      const message = applyApiErrors(error, setError)
      if (message) toast.error(isEditing ? 'Update failed' : 'Create failed', message)
    }

    if (isEditing) {
      updateCoupon.mutate(
        { uuid: coupon.uuid, values: payload },
        {
          onSuccess: () => {
            toast.success('Coupon updated', `"${payload.code}" has been saved.`)
            onClose()
          },
          onError,
        },
      )
    } else {
      createCoupon.mutate(payload, {
        onSuccess: () => {
          toast.success('Coupon created', `"${payload.code}" has been added.`)
          onClose()
        },
        onError,
      })
    }
  }

  const services = servicesPage?.data ?? []

  return (
    <Drawer
      isOpen={isOpen}
      onClose={onClose}
      title={isEditing ? 'Edit Coupon' : 'New Coupon'}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose} disabled={isPending}>
            Cancel
          </Button>
          <Button onClick={handleSubmit(onSubmit)} isLoading={isPending}>
            {isEditing ? 'Save changes' : 'Create coupon'}
          </Button>
        </div>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
        <Input
          label="Coupon Code"
          helperText="Automatically uppercased"
          error={errors.code?.message}
          {...register('code')}
        />

        <Input label="Name" helperText="Optional — e.g. Eid special" error={errors.name?.message} {...register('name')} />

        <div className="grid grid-cols-2 gap-4">
          <Select label="Discount Type" options={DISCOUNT_TYPE_OPTIONS} {...register('discount_type')} />
          <Input label="Discount Value" type="number" step="0.01" min="0" error={errors.discount_value?.message} {...register('discount_value')} />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <Input label="Minimum Amount" type="number" step="0.01" min="0" helperText="Optional" error={errors.min_amount?.message} {...register('min_amount')} />
          <Input label="Maximum Discount" type="number" step="0.01" min="0" helperText="Caps a percentage discount" error={errors.max_discount?.message} {...register('max_discount')} />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <Input label="Valid from" type="datetime-local" helperText="Optional — salon time" error={errors.starts_at?.message} {...register('starts_at')} />
          <Input label="Expires at" type="datetime-local" helperText="Optional — salon time" error={errors.expires_at?.message} {...register('expires_at')} />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <Input label="Usage Limit" type="number" min="1" helperText="Total uses allowed — 1 = one-time coupon" error={errors.usage_limit?.message} {...register('usage_limit')} />
          <Input label="Per-Customer Limit" type="number" min="1" helperText="Optional" error={errors.per_customer_limit?.message} {...register('per_customer_limit')} />
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium text-gray-700">Applicable Services</label>
          <p className="mb-2 text-xs text-gray-500">Leave all unchecked to apply this coupon to every service.</p>
          <div className="max-h-40 space-y-1.5 overflow-y-auto rounded-lg border border-gray-200 p-3">
            {services.map((service) => (
              <label key={service.uuid} className="flex items-center gap-2 text-sm text-gray-700">
                <input
                  type="checkbox"
                  checked={selectedServiceUuids.includes(service.uuid)}
                  onChange={() => toggleService(service.uuid)}
                  className="h-4 w-4 rounded border-gray-300 text-primary focus:ring-2 focus:ring-primary/30"
                />
                {service.name}
              </label>
            ))}
          </div>
        </div>

        {!isSuperAdmin && <p className="rounded-lg bg-gray-50 px-3 py-2 text-xs text-gray-600">This coupon works at your branch only.</p>}
        {isSuperAdmin && branches.length > 1 && (
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">Branches</label>
            <p className="mb-2 text-xs text-gray-500">Leave all unchecked to allow this coupon at every branch.</p>
            <div className="max-h-40 space-y-1.5 overflow-y-auto rounded-lg border border-gray-200 p-3">
              {branches.map((branch) => (
                <label key={branch.uuid} className="flex items-center gap-2 text-sm text-gray-700">
                  <input
                    type="checkbox"
                    checked={selectedBranchUuids.includes(branch.uuid)}
                    onChange={() => toggleBranch(branch.uuid)}
                    className="h-4 w-4 rounded border-gray-300 text-primary focus:ring-2 focus:ring-primary/30"
                  />
                  {branch.name}
                </label>
              ))}
            </div>
          </div>
        )}

        <Select label="Status" options={STATUS_OPTIONS} helperText="Inactive coupons are refused at the till." {...register('status')} />
      </form>
    </Drawer>
  )
}
