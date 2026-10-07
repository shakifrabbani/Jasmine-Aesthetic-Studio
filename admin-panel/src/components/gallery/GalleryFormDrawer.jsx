import { useEffect, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { ImagePlus, X } from 'lucide-react'
import { Drawer } from '@/components/ui/Drawer'
import { Button, Input, Textarea, Select, Checkbox } from '@/components/ui'
import { useCreateGalleryItem, useUpdateGalleryItem, useGalleryCategories } from '@/hooks/useGallery'
import { useToast } from '@/hooks/useToast'
import { applyApiErrors } from '@/utils/applyApiErrors'

const STATUS_OPTIONS = [
  { value: 'draft', label: 'Draft' },
  { value: 'published', label: 'Published' },
  { value: 'archived', label: 'Archived' },
]

const gallerySchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(255),
  alt_text: z.string().trim().max(255).or(z.literal('')),
  caption: z.string().trim().max(500).or(z.literal('')),
  description: z.string().max(2000).or(z.literal('')),
  category: z.string().trim().min(1, 'Category is required').max(255),
  is_featured: z.boolean(),
  status: z.enum(['draft', 'published', 'archived']),
})

const emptyValues = {
  title: '',
  alt_text: '',
  caption: '',
  description: '',
  category: '',
  is_featured: false,
  status: 'draft',
}

function valuesFromItem(item) {
  return {
    title: item.title,
    alt_text: item.alt_text ?? '',
    caption: item.caption ?? '',
    description: item.description ?? '',
    category: item.category ?? '',
    is_featured: item.is_featured,
    status: item.status,
  }
}

export function GalleryFormDrawer({ isOpen, onClose, item }) {
  const isEditing = Boolean(item)

  const createItem = useCreateGalleryItem()
  const updateItem = useUpdateGalleryItem()
  const { data: categories } = useGalleryCategories()
  const toast = useToast()

  const [imageFile, setImageFile] = useState(null)
  const [imagePreview, setImagePreview] = useState(null)
  const fileInputRef = useRef(null)

  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(gallerySchema),
    defaultValues: emptyValues,
  })

  useEffect(() => {
    if (!isOpen) return
    reset(item ? valuesFromItem(item) : emptyValues)
    setImageFile(null)
    setImagePreview(item?.image_url ?? null)
  }, [isOpen, item, reset])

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

  const isPending = createItem.isPending || updateItem.isPending

  const onSubmit = (values) => {
    if (!isEditing && !imageFile) {
      toast.error('Image required', 'Choose a photo to upload.')
      return
    }

    const payload = imageFile ? { ...values, image: imageFile } : values

    const onError = (error) => {
      const message = applyApiErrors(error, setError)
      if (message) toast.error(isEditing ? 'Update failed' : 'Upload failed', message)
    }

    if (isEditing) {
      updateItem.mutate(
        { uuid: item.uuid, values: payload },
        {
          onSuccess: () => {
            toast.success('Photo updated', `"${values.title}" has been saved.`)
            onClose()
          },
          onError,
        },
      )
    } else {
      createItem.mutate(payload, {
        onSuccess: () => {
          toast.success('Photo uploaded', `"${values.title}" has been added to the gallery.`)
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
      title={isEditing ? 'Edit Photo' : 'Add Photo'}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose} disabled={isPending}>
            Cancel
          </Button>
          <Button onClick={handleSubmit(onSubmit)} isLoading={isPending}>
            {isEditing ? 'Save changes' : 'Upload photo'}
          </Button>
        </div>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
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

        <Input label="Title" error={errors.title?.message} {...register('title')} />

        <Input
          label="Alt Text"
          helperText="Describes the image for accessibility and SEO."
          error={errors.alt_text?.message}
          {...register('alt_text')}
        />

        <Select
          label="Category"
          placeholder="Select a category…"
          options={(categories ?? []).map((c) => ({ value: c, label: c }))}
          error={errors.category?.message}
          {...register('category')}
        />

        <Textarea label="Caption" rows={2} error={errors.caption?.message} {...register('caption')} />

        <Textarea label="Description" rows={3} {...register('description')} />

        <Select label="Status" options={STATUS_OPTIONS} {...register('status')} />

        <Checkbox label="Featured photo" {...register('is_featured')} />
      </form>
    </Drawer>
  )
}
