import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Drawer } from '@/components/ui/Drawer'
import { Button, Input, DatePicker, Select } from '@/components/ui'
import { useCreateCoupon, useUpdateCoupon } from '@/hooks/useCoupons'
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
    discount_type: z.enum(['percentage', 'fixed']),
    discount_value: z.string().min(1, 'Discount value is required').refine((v) => !isNaN(Number(v)) && Number(v) >= 0, 'Enter a valid amount'),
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

function valuesFromCoupon(coupon) {
  return {
    code: coupon.code,
    discount_type: coupon.discount_type,
    discount_value: String(coupon.discount_value),
    min_amount: coupon.min_amount !== null ? String(coupon.min_amount) : '',
    max_discount: coupon.max_discount !== null ? String(coupon.max_discount) : '',
    starts_at: coupon.starts_at ? coupon.starts_at.slice(0, 10) : '',
    expires_at: coupon.expires_at ? coupon.expires_at.slice(0, 10) : '',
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
  const toast = useToast()

  const [selectedServiceUuids, setSelectedServiceUuids] = useState([])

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
  }, [isOpen, coupon, reset])

  const isPending = createCoupon.isPending || updateCoupon.isPending

  const toggleService = (uuid) => {
    setSelectedServiceUuids((prev) => (prev.includes(uuid) ? prev.filter((id) => id !== uuid) : [...prev, uuid]))
  }

  const onSubmit = (values) => {
    const payload = {
      ...values,
      code: values.code.toUpperCase(),
      starts_at: values.starts_at || null,
      expires_at: values.expires_at || null,
      service_uuids: selectedServiceUuids,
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

        <div className="grid grid-cols-2 gap-4">
          <Select label="Discount Type" options={DISCOUNT_TYPE_OPTIONS} {...register('discount_type')} />
          <Input label="Discount Value" type="number" step="0.01" min="0" error={errors.discount_value?.message} {...register('discount_value')} />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <Input label="Minimum Amount" type="number" step="0.01" min="0" helperText="Optional" error={errors.min_amount?.message} {...register('min_amount')} />
          <Input label="Maximum Discount" type="number" step="0.01" min="0" helperText="Caps a percentage discount" error={errors.max_discount?.message} {...register('max_discount')} />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <DatePicker label="Start Date" helperText="Optional" error={errors.starts_at?.message} {...register('starts_at')} />
          <DatePicker label="Expiry Date" helperText="Optional" error={errors.expires_at?.message} {...register('expires_at')} />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <Input label="Usage Limit" type="number" min="1" helperText="Total redemptions allowed" error={errors.usage_limit?.message} {...register('usage_limit')} />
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

        <Select label="Status" options={STATUS_OPTIONS} {...register('status')} />
      </form>
    </Drawer>
  )
}
