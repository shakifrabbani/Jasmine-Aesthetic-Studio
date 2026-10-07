import { useEffect, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { ImagePlus, X } from 'lucide-react'
import { Drawer } from '@/components/ui/Drawer'
import { Button, Input, Textarea, DatePicker, Select, Checkbox } from '@/components/ui'
import { useCreateOffer, useUpdateOffer } from '@/hooks/useOffers'
import { useServicesList } from '@/hooks/useServices'
import { useToast } from '@/hooks/useToast'
import { applyApiErrors } from '@/utils/applyApiErrors'
import { slugify } from '@/utils/slugify'

const LOOKUP_PARAMS = { per_page: 100 }

const DISCOUNT_TYPE_OPTIONS = [
  { value: 'percentage', label: 'Percentage' },
  { value: 'fixed', label: 'Fixed Amount' },
]

const STATUS_OPTIONS = [
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' },
]

const offerSchema = z
  .object({
    name: z.string().trim().min(1, 'Name is required').max(255),
    slug: z
      .string()
      .trim()
      .max(255)
      .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Use lowercase letters, numbers, and hyphens only')
      .or(z.literal('')),
    description: z.string().max(10000).or(z.literal('')),
    discount_type: z.enum(['percentage', 'fixed']),
    discount_value: z.string().min(1, 'Discount value is required').refine((v) => !isNaN(Number(v)) && Number(v) >= 0, 'Enter a valid amount'),
    starts_at: z.string().min(1, 'Start date is required'),
    ends_at: z.string().min(1, 'End date is required'),
    coupon_code: z.string().max(50).or(z.literal('')),
    usage_limit: z.string().refine((v) => v === '' || (Number.isInteger(Number(v)) && Number(v) >= 1), 'Enter a whole number'),
    min_order_value: z.string().refine((v) => v === '' || (!isNaN(Number(v)) && Number(v) >= 0), 'Enter a valid amount'),
    status: z.enum(['active', 'inactive']),
    is_featured: z.boolean(),
    display_order: z.string().refine((v) => v === '' || (Number.isInteger(Number(v)) && Number(v) >= 0), 'Enter a whole number'),
    cta_text: z.string().max(50).or(z.literal('')),
    cta_url: z.string().max(255).or(z.literal('')),
  })
  .refine((data) => new Date(data.ends_at) > new Date(data.starts_at), {
    message: 'End date must be after the start date',
    path: ['ends_at'],
  })
  .refine((data) => data.discount_type !== 'percentage' || Number(data.discount_value) <= 100, {
    message: 'A percentage discount cannot exceed 100',
    path: ['discount_value'],
  })

const emptyValues = {
  name: '',
  slug: '',
  description: '',
  discount_type: 'percentage',
  discount_value: '',
  starts_at: '',
  ends_at: '',
  coupon_code: '',
  usage_limit: '',
  min_order_value: '',
  status: 'active',
  is_featured: false,
  display_order: '',
  cta_text: '',
  cta_url: '',
}

function toDatetimeLocal(isoString) {
  if (!isoString) return ''
  return isoString.slice(0, 16)
}

function valuesFromOffer(offer) {
  return {
    name: offer.name,
    slug: offer.slug ?? '',
    description: offer.description ?? '',
    discount_type: offer.discount_type,
    discount_value: String(offer.discount_value),
    starts_at: toDatetimeLocal(offer.starts_at),
    ends_at: toDatetimeLocal(offer.ends_at),
    coupon_code: offer.coupon_code ?? '',
    usage_limit: offer.usage_limit !== null ? String(offer.usage_limit) : '',
    min_order_value: offer.min_order_value !== null ? String(offer.min_order_value) : '',
    status: offer.status,
    is_featured: offer.is_featured,
    display_order: String(offer.display_order ?? 0),
    cta_text: offer.cta_text ?? '',
    cta_url: offer.cta_url ?? '',
  }
}

function ImageField({ label, preview, onChange, onClear, inputRef }) {
  return (
    <div>
      <label className="mb-1 block text-sm font-medium text-gray-700">{label}</label>
      <div className="flex items-center gap-4">
        <div className="flex h-16 w-24 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-dashed border-gray-300 bg-gray-50">
          {preview ? <img src={preview} alt="" className="h-full w-full object-cover" /> : <ImagePlus size={20} className="text-gray-300" />}
        </div>
        <div className="flex flex-col gap-1.5">
          <input
            ref={inputRef}
            type="file"
            accept="image/*"
            onChange={onChange}
            className="text-xs text-gray-500 file:mr-2 file:rounded-md file:border-0 file:bg-gray-100 file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-gray-700 hover:file:bg-gray-200"
          />
          {preview && (
            <button type="button" onClick={onClear} className="flex w-fit items-center gap-1 text-xs text-red-600 hover:underline">
              <X size={12} /> Remove
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

export function OfferFormDrawer({ isOpen, onClose, offer }) {
  const isEditing = Boolean(offer)

  const createOffer = useCreateOffer()
  const updateOffer = useUpdateOffer()
  const { data: servicesPage } = useServicesList(LOOKUP_PARAMS)
  const toast = useToast()

  const [bannerFile, setBannerFile] = useState(null)
  const [bannerPreview, setBannerPreview] = useState(null)
  const [thumbnailFile, setThumbnailFile] = useState(null)
  const [thumbnailPreview, setThumbnailPreview] = useState(null)
  const [selectedServiceUuids, setSelectedServiceUuids] = useState([])
  const [slugTouched, setSlugTouched] = useState(false)
  const bannerInputRef = useRef(null)
  const thumbnailInputRef = useRef(null)

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    setError,
    reset,
    formState: { errors },
  } = useForm({ resolver: zodResolver(offerSchema), defaultValues: emptyValues })

  const name = watch('name')

  useEffect(() => {
    if (!isOpen) return
    reset(offer ? valuesFromOffer(offer) : emptyValues)
    setBannerFile(null)
    setBannerPreview(offer?.banner_image_url ?? null)
    setThumbnailFile(null)
    setThumbnailPreview(offer?.thumbnail_url ?? null)
    setSelectedServiceUuids((offer?.applicable_services ?? []).map((s) => s.uuid))
    setSlugTouched(isEditing)
  }, [isOpen, offer, isEditing, reset])

  useEffect(() => {
    if (isEditing || slugTouched) return
    setValue('slug', slugify(name || ''))
  }, [name, isEditing, slugTouched, setValue])

  const isPending = createOffer.isPending || updateOffer.isPending

  const toggleService = (uuid) => {
    setSelectedServiceUuids((prev) => (prev.includes(uuid) ? prev.filter((id) => id !== uuid) : [...prev, uuid]))
  }

  const onSubmit = (values) => {
    const payload = {
      ...values,
      starts_at: values.starts_at.replace('T', ' ') + ':00',
      ends_at: values.ends_at.replace('T', ' ') + ':00',
      service_uuids: selectedServiceUuids,
      ...(bannerFile ? { banner_image: bannerFile } : {}),
      ...(thumbnailFile ? { thumbnail: thumbnailFile } : {}),
    }

    const onError = (error) => {
      const message = applyApiErrors(error, setError)
      if (message) toast.error(isEditing ? 'Update failed' : 'Create failed', message)
    }

    if (isEditing) {
      updateOffer.mutate(
        { uuid: offer.uuid, values: payload },
        {
          onSuccess: () => {
            toast.success('Offer updated', `"${values.name}" has been saved.`)
            onClose()
          },
          onError,
        },
      )
    } else {
      createOffer.mutate(payload, {
        onSuccess: () => {
          toast.success('Offer created', `"${values.name}" has been added.`)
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
      title={isEditing ? 'Edit Offer' : 'New Offer'}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose} disabled={isPending}>
            Cancel
          </Button>
          <Button onClick={handleSubmit(onSubmit)} isLoading={isPending}>
            {isEditing ? 'Save changes' : 'Create offer'}
          </Button>
        </div>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
        <ImageField
          label="Banner Image"
          preview={bannerPreview}
          inputRef={bannerInputRef}
          onChange={(e) => {
            const file = e.target.files?.[0]
            if (!file) return
            setBannerFile(file)
            setBannerPreview(URL.createObjectURL(file))
          }}
          onClear={() => {
            setBannerFile(null)
            setBannerPreview(null)
            if (bannerInputRef.current) bannerInputRef.current.value = ''
          }}
        />
        <ImageField
          label="Thumbnail"
          preview={thumbnailPreview}
          inputRef={thumbnailInputRef}
          onChange={(e) => {
            const file = e.target.files?.[0]
            if (!file) return
            setThumbnailFile(file)
            setThumbnailPreview(URL.createObjectURL(file))
          }}
          onClear={() => {
            setThumbnailFile(null)
            setThumbnailPreview(null)
            if (thumbnailInputRef.current) thumbnailInputRef.current.value = ''
          }}
        />

        <Input
          label="Offer Name"
          helperText="Shown as the second line of the homepage banner's heading, under the discount (e.g. 'On Your First Visit')."
          error={errors.name?.message}
          {...register('name')}
        />
        <Input
          label="Slug"
          error={errors.slug?.message}
          helperText="Leave blank to auto-generate from the name."
          {...register('slug', { onChange: () => setSlugTouched(true) })}
        />
        <Textarea
          label="Description"
          rows={3}
          helperText="Shown as the paragraph under the heading on the homepage banner."
          error={errors.description?.message}
          {...register('description')}
        />

        <div className="grid grid-cols-2 gap-4">
          <Select label="Discount Type" options={DISCOUNT_TYPE_OPTIONS} {...register('discount_type')} />
          <Input
            label="Discount Value"
            type="number"
            step="0.01"
            min="0"
            helperText="Shown as the banner's first heading line, e.g. 'Get 20% Off'."
            error={errors.discount_value?.message}
            {...register('discount_value')}
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <DatePicker label="Start Date" type="datetime-local" error={errors.starts_at?.message} {...register('starts_at')} />
          <DatePicker label="End Date" type="datetime-local" error={errors.ends_at?.message} {...register('ends_at')} />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <Input label="Coupon Code" helperText="Optional" error={errors.coupon_code?.message} {...register('coupon_code')} />
          <Input label="Usage Limit" type="number" min="1" helperText="Optional" error={errors.usage_limit?.message} {...register('usage_limit')} />
        </div>

        <Input label="Minimum Order Value" type="number" step="0.01" min="0" helperText="Optional" error={errors.min_order_value?.message} {...register('min_order_value')} />

        <div>
          <label className="mb-1 block text-sm font-medium text-gray-700">Applicable Services</label>
          <p className="mb-2 text-xs text-gray-500">Leave all unchecked to apply this offer to every service.</p>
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

        <div className="grid grid-cols-2 gap-4">
          <Select label="Status" options={STATUS_OPTIONS} {...register('status')} />
          <Input label="Display Order" type="number" min="0" error={errors.display_order?.message} {...register('display_order')} />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <Input
            label="CTA Text"
            helperText="Button label, e.g. 'Book Now' — always displays in capitals on the site, whatever case you type here."
            error={errors.cta_text?.message}
            {...register('cta_text')}
          />
          <Input label="CTA URL" error={errors.cta_url?.message} {...register('cta_url')} />
        </div>

        <Checkbox label="Featured offer" {...register('is_featured')} />
      </form>
    </Drawer>
  )
}
