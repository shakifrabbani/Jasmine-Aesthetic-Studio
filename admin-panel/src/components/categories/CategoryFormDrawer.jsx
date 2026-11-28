import { useEffect, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { ImagePlus, X } from 'lucide-react'
import { Drawer } from '@/components/ui/Drawer'
import { Button, Checkbox, Input, Select, Textarea } from '@/components/ui'
import { useCreateCategory, useUpdateCategory } from '@/hooks/useCategories'
import { useToast } from '@/hooks/useToast'
import { applyApiErrors } from '@/utils/applyApiErrors'
import { slugify } from '@/utils/slugify'

const STATUS_OPTIONS = [
  { value: 'draft', label: 'Draft' },
  { value: 'published', label: 'Published' },
  { value: 'archived', label: 'Archived' },
]

const categorySchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(255),
  slug: z
    .string()
    .trim()
    .max(255)
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Use lowercase letters, numbers, and hyphens only')
    .or(z.literal('')),
  status: z.enum(['draft', 'published', 'archived']),
  display_order: z.string().refine((v) => v === '' || (Number.isInteger(Number(v)) && Number(v) >= 0), 'Whole number, 0 or more'),
  pos_price_editable: z.boolean(),
  description: z.string().max(1000).or(z.literal('')),
})

const emptyValues = { name: '', slug: '', status: 'published', display_order: '', pos_price_editable: false, description: '' }

function valuesFromCategory(category) {
  return {
    name: category.name,
    slug: category.slug ?? '',
    status: category.status,
    display_order: String(category.display_order ?? ''),
    pos_price_editable: Boolean(category.pos_price_editable),
    description: category.description ?? '',
  }
}

export function CategoryFormDrawer({ isOpen, onClose, category }) {
  const isEditing = Boolean(category)
  const createCategory = useCreateCategory()
  const updateCategory = useUpdateCategory()
  const toast = useToast()

  const [imageFile, setImageFile] = useState(null)
  const [imagePreview, setImagePreview] = useState(null)
  const [slugTouched, setSlugTouched] = useState(false)
  const fileInputRef = useRef(null)

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    setError,
    reset,
    formState: { errors },
  } = useForm({ resolver: zodResolver(categorySchema), defaultValues: emptyValues })

  const name = watch('name')

  useEffect(() => {
    if (!isOpen) return
    reset(category ? valuesFromCategory(category) : emptyValues)
    setImageFile(null)
    setImagePreview(category?.image_url ?? null)
    setSlugTouched(isEditing)
  }, [isOpen, category, isEditing, reset])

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

  const isPending = createCategory.isPending || updateCategory.isPending

  const onSubmit = (values) => {
    const payload = imageFile ? { ...values, image: imageFile } : values
    const onError = (error) => {
      const message = applyApiErrors(error, setError)
      if (message) toast.error(isEditing ? 'Update failed' : 'Create failed', message)
    }

    if (isEditing) {
      updateCategory.mutate(
        { uuid: category.uuid, values: payload },
        {
          onSuccess: () => {
            toast.success('Category updated', `"${values.name}" has been saved.`)
            onClose()
          },
          onError,
        },
      )
    } else {
      createCategory.mutate(payload, {
        onSuccess: () => {
          toast.success('Category created', `"${values.name}" has been added.`)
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
      title={isEditing ? 'Edit Category' : 'New Category'}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose} disabled={isPending}>
            Cancel
          </Button>
          <Button onClick={handleSubmit(onSubmit)} isLoading={isPending}>
            {isEditing ? 'Save changes' : 'Create category'}
          </Button>
        </div>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
        <div>
          <label className="mb-1 block text-sm font-medium text-gray-700">Image</label>
          <p className="mb-2 text-xs text-gray-500">The picture on this category's tile at the till. A square picture shows whole.</p>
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

        <Input
          label="Slug"
          error={errors.slug?.message}
          helperText="Leave blank to auto-generate from the name."
          {...register('slug', { onChange: () => setSlugTouched(true) })}
        />

        <Textarea label="Description" rows={2} helperText="Optional. Shown under the category on the website." error={errors.description?.message} {...register('description')} />

        <Input
          label="Menu position"
          type="number"
          min="0"
          error={errors.display_order?.message}
          helperText={isEditing ? 'Lower shows first, on the till and the website.' : 'Lower shows first. Leave blank to add it at the end.'}
          {...register('display_order')}
        />

        <Select
          label="Status"
          options={STATUS_OPTIONS}
          helperText="Only published categories, and their services, are on the till and the website. Renaming one renames it on its services too."
          {...register('status')}
        />

        <div className="rounded-lg border border-gray-200 p-3">
          <Checkbox label="Prices can be set at the till" {...register('pos_price_editable')} />
          <p className="mt-1.5 text-xs text-gray-500">
            The till may charge its own price for this category's services on a bill (the menu price is kept beside it). Every other price, and
            every deal, stays fixed. Only one category can have this — turning it on here turns it off wherever it was.
          </p>
        </div>
      </form>
    </Drawer>
  )
}
