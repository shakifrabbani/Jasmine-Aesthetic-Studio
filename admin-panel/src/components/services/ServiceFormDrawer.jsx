import { useEffect, useMemo, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { ImagePlus, X } from 'lucide-react'
import { Drawer } from '@/components/ui/Drawer'
import { Alert, Button, Input, Textarea, Select, Checkbox } from '@/components/ui'
import { useCreateService, useUpdateService } from '@/hooks/useServices'
import { useCategoriesList } from '@/hooks/useCategories'
import { useToast } from '@/hooks/useToast'
import { applyApiErrors } from '@/utils/applyApiErrors'
import { slugify } from '@/utils/slugify'
import { valuesFromService } from '@/utils/serviceForm'
import { PricingFields } from '@/components/pricing/PricingFields'
import { pricingErrors, pricingPayload, pricingValues } from '@/utils/pricing'

const STATUS_OPTIONS = [
  { value: 'draft', label: 'Draft' },
  { value: 'published', label: 'Published' },
  { value: 'archived', label: 'Archived' },
]

// Gender is what splits the public Ladies/Gents price-guide page — left
// blank, a service just doesn't appear there (it can still show elsewhere,
// e.g. the homepage teaser grid, same as before this field existed).
const GENDER_OPTIONS = [
  { value: '', label: 'Not specified (not on the price guide)' },
  { value: 'female', label: 'Female (Ladies)' },
  { value: 'male', label: 'Male (Gents)' },
]

// Every numeric field stays a plain string end-to-end (matches how HTML
// inputs and FormData naturally work) rather than coercing to JS numbers —
// that sidesteps Zod turning an intentionally-cleared field (e.g. removing a
// discount) into 0 or undefined before it reaches the "clear this field on
// the server" signal the backend expects. See toFormData's docblock.
const serviceSchema = z
  .object({
    name: z.string().trim().min(1, 'Name is required').max(255),
    slug: z
      .string()
      .trim()
      .max(255)
      .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Use lowercase letters, numbers, and hyphens only')
      .or(z.literal('')),
    category: z.string().trim().min(1, 'Category is required').max(255),
    gender: z.enum(['male', 'female', '']),
    description: z.string().max(5000).or(z.literal('')),
    // The price itself is checked with the rest of the pricing (PricingFields).
    price: z.string(),
    discount_price: z.string().refine((v) => v === '' || (!isNaN(Number(v)) && Number(v) >= 0), 'Enter a valid amount'),
    // Optional — not every deal/package has a fixed length. Left blank, the
    // booking engine falls back to a default rather than requiring one here.
    duration_minutes: z
      .string()
      .refine((v) => v === '' || (Number.isInteger(Number(v)) && Number(v) >= 1), 'Enter a whole number of minutes'),
    is_featured: z.boolean(),
    display_order: z.string().refine((v) => v === '' || (Number.isInteger(Number(v)) && Number(v) >= 0), 'Enter a whole number'),
    status: z.enum(['draft', 'published', 'archived']),
    meta_title: z.string().max(255).or(z.literal('')),
    meta_description: z.string().max(500).or(z.literal('')),
  })
  .refine((data) => data.discount_price === '' || data.price === '' || Number(data.discount_price) < Number(data.price), {
    message: 'Discount price must be less than the regular price',
    path: ['discount_price'],
  })

const emptyValues = {
  name: '',
  slug: '',
  category: '',
  gender: '',
  description: '',
  price: '',
  discount_price: '',
  duration_minutes: '',
  is_featured: false,
  display_order: '',
  status: 'draft',
  meta_title: '',
  meta_description: '',
}

/**
 * branchMode: an item on one branch's own menu — no website-only fields
 * (slug, featured, SEO, price-guide gender). `branchUuid` (Super Admin
 * adding to a focused branch) says which branch's menu it goes on; a Branch
 * Admin's always go on their own. `notice` is shown above the form (e.g.
 * what editing a salon item from inside a branch changes).
 */
export function ServiceFormDrawer({ isOpen, onClose, service, defaultCategory, entityLabel = 'Service', branchMode = false, branchUuid, notice }) {
  const isEditing = Boolean(service)

  const createService = useCreateService()
  const updateService = useUpdateService()
  // The real Categories admin section (Categories nav item) is what
  // populates this dropdown — not a list derived from existing services —
  // so a category shows up here the moment it's created, even before any
  // service uses it yet.
  const { data: categoriesPage } = useCategoriesList({ per_page: 100, 'filter[status]': 'published' })
  const toast = useToast()

  const [imageFile, setImageFile] = useState(null)
  const [imagePreview, setImagePreview] = useState(null)
  const [slugTouched, setSlugTouched] = useState(false)
  const [pricing, setPricing] = useState(() => pricingValues(null))
  const [pricingProblems, setPricingProblems] = useState({})
  const fileInputRef = useRef(null)

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    setError,
    reset,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(serviceSchema),
    defaultValues: emptyValues,
  })

  const name = watch('name')

  // Legacy services may carry a free-text category from before this was a
  // managed list (or one that's since been archived/deleted) — keep it
  // selectable rather than silently blanking the field out from under them.
  const categoryOptions = useMemo(() => {
    const names = (categoriesPage?.data ?? []).map((c) => c.name)
    const existing = service?.category ?? defaultCategory
    if (existing && !names.includes(existing)) names.unshift(existing)
    return names.map((n) => ({ value: n, label: n }))
  }, [categoriesPage, service, defaultCategory])

  // Reset to the right values whenever the drawer opens for a new
  // create/edit target, and again on close so it doesn't flash stale data
  // the next time it opens.
  useEffect(() => {
    if (!isOpen) return
    reset(service ? valuesFromService(service) : { ...emptyValues, category: defaultCategory ?? '', ...(branchMode ? { gender: 'female', status: 'published' } : {}) })
    setImageFile(null)
    setImagePreview(service?.image_url ?? null)
    setPricing(pricingValues(service))
    setPricingProblems({})
    setSlugTouched(isEditing)
  }, [isOpen, service, isEditing, defaultCategory, branchMode, reset])

  // Live slug preview while creating — stops once the user has actually
  // typed into the slug field themselves, so it never clobbers a deliberate
  // manual value.
  useEffect(() => {
    if (isEditing || slugTouched) return
    setValue('slug', slugify(name || ''))
  }, [name, isEditing, slugTouched, setValue])

  const handleImageChange = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    setImageFile(file)
    setImagePreview(URL.createObjectURL(file))
  }

  const clearImage = () => {
    setImageFile(null)
    setImagePreview(null)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const isPending = createService.isPending || updateService.isPending

  const onSubmit = (formValues) => {
    const problems = pricingErrors(pricing)
    setPricingProblems(problems)
    if (Object.keys(problems).length > 0) {
      toast.error('Check the price', Object.values(problems)[0])
      return
    }
    // A sale price belongs to a fixed price only.
    const values = { ...formValues, ...pricingPayload(pricing), discount_price: pricing.price_type === 'fixed' ? formValues.discount_price : '' }
    const withBranch = branchMode && branchUuid && !isEditing ? { ...values, branch_uuid: branchUuid } : values
    const payload = imageFile ? { ...withBranch, image: imageFile } : withBranch

    const onError = (error) => {
      const fieldErrors = error.response?.data?.errors ?? {}
      const priced = Object.fromEntries(Object.entries(fieldErrors).filter(([k]) => /^(price|max_price|price_options|price_note)/.test(k)).map(([k, m]) => [k.startsWith('price_options') ? 'price_options' : k, m[0]]))
      setPricingProblems(priced)
      const message = applyApiErrors(error, setError)
      if (message) toast.error(isEditing ? 'Update failed' : 'Create failed', message)
    }

    if (isEditing) {
      updateService.mutate(
        { uuid: service.uuid, values: payload },
        {
          onSuccess: () => {
            toast.success(`${entityLabel} updated`, `"${values.name}" has been saved.`)
            onClose()
          },
          onError,
        },
      )
    } else {
      createService.mutate(payload, {
        onSuccess: () => {
          toast.success(`${entityLabel} created`, `"${values.name}" has been added.`)
          onClose()
        },
        onError,
      })
    }
  }

  // A field that fails validation may be scrolled out of view in the drawer;
  // without this the Save button would look like it does nothing.
  const save = handleSubmit(onSubmit, () => toast.error('Check the form', 'Some fields need fixing — they are marked in red.'))

  return (
    <Drawer
      isOpen={isOpen}
      onClose={onClose}
      title={isEditing ? `Edit ${entityLabel}` : `New ${entityLabel}`}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose} disabled={isPending}>
            Cancel
          </Button>
          <Button onClick={save} isLoading={isPending}>
            {isEditing ? 'Save changes' : `Create ${entityLabel.toLowerCase()}`}
          </Button>
        </div>
      }
    >
      <form onSubmit={save} className="space-y-5" noValidate>
        {notice && <Alert variant="info">{notice}</Alert>}

        <div>
          <label className="mb-1 block text-sm font-medium text-gray-700">Image</label>
          <div className="flex items-center gap-4">
            <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-dashed border-gray-300 bg-gray-50">
              {imagePreview ? (
                <img src={imagePreview} alt="" className="h-full w-full object-cover" />
              ) : (
                <ImagePlus size={22} className="text-gray-300" />
              )}
            </div>
            <div className="flex flex-col gap-1.5">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleImageChange}
                className="text-xs text-gray-500 file:mr-2 file:rounded-md file:border-0 file:bg-gray-100 file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-gray-700 hover:file:bg-gray-200"
              />
              {imagePreview && (
                <button
                  type="button"
                  onClick={clearImage}
                  className="flex w-fit items-center gap-1 text-xs text-red-600 hover:underline"
                >
                  <X size={12} /> Remove image
                </button>
              )}
            </div>
          </div>
        </div>

        <Input label="Name" error={errors.name?.message} {...register('name')} />

        {!branchMode && (
          <Input
            label="Slug"
            error={errors.slug?.message}
            helperText="URL-friendly identifier. Leave blank to auto-generate from the name."
            {...register('slug', { onChange: () => setSlugTouched(true) })}
          />
        )}

        <div className="grid grid-cols-2 gap-4">
          <Select
            label="Category"
            options={categoryOptions}
            placeholder="Select a category"
            helperText={categoryOptions.length === 0 ? 'Add one under Categories first.' : undefined}
            error={errors.category?.message}
            {...register('category')}
          />
          {!branchMode && (
            <Select
              label="Gender"
              options={GENDER_OPTIONS}
              helperText="Which price-guide menu this appears on"
              error={errors.gender?.message}
              {...register('gender')}
            />
          )}
        </div>

        <Textarea label="Description" rows={3} {...register('description')} />

        <PricingFields
          value={pricing}
          onChange={(next) => {
            setPricing(next)
            setValue('price', next.price ?? '')
          }}
          errors={pricingProblems}
        />
        {pricing.price_type === 'fixed' && (
          <Input
            label="Discount Price"
            type="number"
            step="0.01"
            min="0"
            helperText="Optional"
            error={errors.discount_price?.message}
            {...register('discount_price')}
          />
        )}

        <div className="grid grid-cols-2 gap-4">
          <Input
            label="Duration (minutes)"
            type="number"
            min="1"
            helperText="Optional"
            error={errors.duration_minutes?.message}
            {...register('duration_minutes')}
          />
          <Select label="Status" options={STATUS_OPTIONS} {...register('status')} />
        </div>

        {!branchMode && (
          <div className="grid grid-cols-2 items-end gap-4">
            <Input
              label="Order on the menu"
              type="number"
              min="0"
              helperText="Lower numbers come first"
              error={errors.display_order?.message}
              {...register('display_order')}
            />
            <Checkbox label="Featured on the website" {...register('is_featured')} />
          </div>
        )}

        <div className={branchMode ? 'hidden' : 'border-t border-gray-100 pt-4'}>
          <p className="mb-3 text-sm font-medium text-gray-700">SEO</p>
          <div className="space-y-4">
            <Input
              label="Meta Title"
              error={errors.meta_title?.message}
              {...register('meta_title')}
            />
            <Textarea
              label="Meta Description"
              rows={2}
              error={errors.meta_description?.message}
              {...register('meta_description')}
            />
          </div>
        </div>
      </form>
    </Drawer>
  )
}
