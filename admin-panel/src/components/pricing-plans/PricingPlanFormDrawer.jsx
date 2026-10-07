import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Plus, X } from 'lucide-react'
import { Drawer } from '@/components/ui/Drawer'
import { Button, Input, Textarea, RichTextEditor, Select, Checkbox } from '@/components/ui'
import { useCreatePricingPlan, useUpdatePricingPlan } from '@/hooks/usePricingPlans'
import { useToast } from '@/hooks/useToast'
import { applyApiErrors } from '@/utils/applyApiErrors'
import { slugify } from '@/utils/slugify'

const BILLING_PERIOD_OPTIONS = [
  { value: 'monthly', label: 'Monthly' },
  { value: 'quarterly', label: 'Quarterly' },
  { value: 'yearly', label: 'Yearly' },
  { value: 'one_time', label: 'One-time' },
]

const STATUS_OPTIONS = [
  { value: 'draft', label: 'Draft' },
  { value: 'published', label: 'Published' },
  { value: 'archived', label: 'Archived' },
]

const planSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(255),
  slug: z
    .string()
    .trim()
    .max(255)
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Use lowercase letters, numbers, and hyphens only')
    .or(z.literal('')),
  short_description: z.string().max(500).or(z.literal('')),
  price: z.string().min(1, 'Price is required').refine((v) => !isNaN(Number(v)) && Number(v) >= 0, 'Enter a valid price'),
  billing_period: z.enum(['monthly', 'quarterly', 'yearly', 'one_time']),
  currency: z.string().trim().min(1).max(10),
  is_popular: z.boolean(),
  badge_text: z.string().max(50).or(z.literal('')),
  cta_text: z.string().max(50).or(z.literal('')),
  cta_url: z.string().max(255).or(z.literal('')),
  status: z.enum(['draft', 'published', 'archived']),
  is_featured: z.boolean(),
  seo_title: z.string().max(255).or(z.literal('')),
  seo_description: z.string().max(500).or(z.literal('')),
})

const emptyValues = {
  name: '',
  slug: '',
  short_description: '',
  price: '',
  billing_period: 'monthly',
  currency: 'PKR',
  is_popular: false,
  badge_text: '',
  cta_text: 'Get Started',
  cta_url: '',
  status: 'draft',
  is_featured: false,
  seo_title: '',
  seo_description: '',
}

function valuesFromPlan(plan) {
  return {
    name: plan.name,
    slug: plan.slug ?? '',
    short_description: plan.short_description ?? '',
    price: String(plan.price),
    billing_period: plan.billing_period,
    currency: plan.currency ?? 'AED',
    is_popular: plan.is_popular,
    badge_text: plan.badge_text ?? '',
    cta_text: plan.cta_text ?? '',
    cta_url: plan.cta_url ?? '',
    status: plan.status,
    is_featured: plan.is_featured,
    seo_title: plan.seo_title ?? '',
    seo_description: plan.seo_description ?? '',
  }
}

export function PricingPlanFormDrawer({ isOpen, onClose, plan }) {
  const isEditing = Boolean(plan)

  const createPlan = useCreatePricingPlan()
  const updatePlan = useUpdatePricingPlan()
  const toast = useToast()

  const [description, setDescription] = useState('')
  const [features, setFeatures] = useState([])
  const [featureDraft, setFeatureDraft] = useState('')
  const [slugTouched, setSlugTouched] = useState(false)

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    setError,
    reset,
    formState: { errors },
  } = useForm({ resolver: zodResolver(planSchema), defaultValues: emptyValues })

  const name = watch('name')

  useEffect(() => {
    if (!isOpen) return
    reset(plan ? valuesFromPlan(plan) : emptyValues)
    setDescription(plan?.description ?? '')
    setFeatures(plan?.features ?? [])
    setFeatureDraft('')
    setSlugTouched(isEditing)
  }, [isOpen, plan, isEditing, reset])

  useEffect(() => {
    if (isEditing || slugTouched) return
    setValue('slug', slugify(name || ''))
  }, [name, isEditing, slugTouched, setValue])

  const addFeature = () => {
    const text = featureDraft.trim()
    if (!text) return
    setFeatures((prev) => [...prev, text])
    setFeatureDraft('')
  }

  const removeFeature = (index) => {
    setFeatures((prev) => prev.filter((_, i) => i !== index))
  }

  const isPending = createPlan.isPending || updatePlan.isPending

  const onSubmit = (values) => {
    const payload = { ...values, description, features }

    const onError = (error) => {
      const message = applyApiErrors(error, setError)
      if (message) toast.error(isEditing ? 'Update failed' : 'Create failed', message)
    }

    if (isEditing) {
      updatePlan.mutate(
        { uuid: plan.uuid, values: payload },
        {
          onSuccess: () => {
            toast.success('Pricing plan updated', `"${values.name}" has been saved.`)
            onClose()
          },
          onError,
        },
      )
    } else {
      createPlan.mutate(payload, {
        onSuccess: () => {
          toast.success('Pricing plan created', `"${values.name}" has been added.`)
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
      title={isEditing ? 'Edit Pricing Plan' : 'New Pricing Plan'}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose} disabled={isPending}>
            Cancel
          </Button>
          <Button onClick={handleSubmit(onSubmit)} isLoading={isPending}>
            {isEditing ? 'Save changes' : 'Create plan'}
          </Button>
        </div>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
        <Input label="Plan Name" error={errors.name?.message} {...register('name')} />

        <Input
          label="Slug"
          error={errors.slug?.message}
          helperText="Leave blank to auto-generate from the name."
          {...register('slug', { onChange: () => setSlugTouched(true) })}
        />

        <Textarea
          label="Short Description"
          rows={2}
          helperText="A one-line summary shown under the plan name."
          error={errors.short_description?.message}
          {...register('short_description')}
        />

        <RichTextEditor label="Description" value={description} onChange={setDescription} placeholder="Full plan description…" />

        <div className="grid grid-cols-2 gap-4">
          <Input label="Price" type="number" step="0.01" min="0" error={errors.price?.message} {...register('price')} />
          <Input label="Currency" error={errors.currency?.message} {...register('currency')} />
        </div>

        <Select label="Billing Period" options={BILLING_PERIOD_OPTIONS} {...register('billing_period')} />

        <div>
          <label className="mb-1 block text-sm font-medium text-gray-700">Features</label>
          <div className="space-y-2">
            {features.map((feature, index) => (
              <div key={index} className="flex items-center gap-2">
                <span className="flex-1 rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-sm text-gray-700">
                  {feature}
                </span>
                <button
                  type="button"
                  onClick={() => removeFeature(index)}
                  className="rounded-md p-2 text-gray-400 hover:bg-red-50 hover:text-red-600"
                  aria-label={`Remove feature ${feature}`}
                >
                  <X size={15} />
                </button>
              </div>
            ))}
          </div>
          <div className="mt-2 flex items-center gap-2">
            <Input
              value={featureDraft}
              onChange={(e) => setFeatureDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  addFeature()
                }
              }}
              placeholder="e.g. Unlimited bookings"
              className="flex-1"
            />
            <Button type="button" variant="outline" size="sm" leadingIcon={Plus} onClick={addFeature}>
              Add
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <Input label="Badge Text" helperText="Optional" error={errors.badge_text?.message} {...register('badge_text')} />
          <Select label="Status" options={STATUS_OPTIONS} {...register('status')} />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <Input label="CTA Text" error={errors.cta_text?.message} {...register('cta_text')} />
          <Input label="CTA URL" error={errors.cta_url?.message} {...register('cta_url')} />
        </div>

        <div className="flex items-center gap-6">
          <Checkbox label="Most popular" {...register('is_popular')} />
          <Checkbox label="Featured" {...register('is_featured')} />
        </div>

        <div className="border-t border-gray-100 pt-4">
          <p className="mb-3 text-sm font-medium text-gray-700">SEO</p>
          <div className="space-y-4">
            <Input label="SEO Title" error={errors.seo_title?.message} {...register('seo_title')} />
            <Textarea label="SEO Description" rows={2} error={errors.seo_description?.message} {...register('seo_description')} />
          </div>
        </div>
      </form>
    </Drawer>
  )
}
