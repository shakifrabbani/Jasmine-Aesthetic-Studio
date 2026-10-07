import { useEffect, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { ImagePlus, X } from 'lucide-react'
import { Drawer } from '@/components/ui/Drawer'
import { Button, Input, Textarea, Select } from '@/components/ui'
import { useCreateHeroSlide, useUpdateHeroSlide } from '@/hooks/useHeroSlides'
import { useToast } from '@/hooks/useToast'
import { applyApiErrors } from '@/utils/applyApiErrors'
import { validateImageFile } from '@/utils/validateImageFile'

const STATUS_OPTIONS = [
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' },
]

const heroSlideSchema = z.object({
  badge_text: z.string().max(255).or(z.literal('')),
  heading: z.string().trim().min(1, 'Heading is required').max(255),
  highlighted_heading: z.string().max(255).or(z.literal('')),
  description: z.string().max(2000).or(z.literal('')),
  primary_button_text: z.string().max(100).or(z.literal('')),
  primary_button_link: z.string().max(255).or(z.literal('')),
  secondary_button_text: z.string().max(100).or(z.literal('')),
  secondary_button_link: z.string().max(255).or(z.literal('')),
  status: z.enum(['active', 'inactive']),
})

// The fields RHF has registered — see applyApiErrors(): a server error on
// anything outside this list (i.e. the two file inputs) has no input to
// render under and must be toasted instead of silently dropped.
const FORM_FIELDS = Object.keys(heroSlideSchema.shape)

const emptyValues = {
  badge_text: '',
  heading: '',
  highlighted_heading: '',
  description: '',
  primary_button_text: '',
  primary_button_link: '',
  secondary_button_text: '',
  secondary_button_link: '',
  status: 'active',
}

function valuesFromSlide(slide) {
  return {
    badge_text: slide.badge_text ?? '',
    heading: slide.heading,
    highlighted_heading: slide.highlighted_heading ?? '',
    description: slide.description ?? '',
    primary_button_text: slide.primary_button_text ?? '',
    primary_button_link: slide.primary_button_link ?? '',
    secondary_button_text: slide.secondary_button_text ?? '',
    secondary_button_link: slide.secondary_button_link ?? '',
    status: slide.status,
  }
}

function ImagePicker({ label, preview, onChange, onClear, inputRef, error }) {
  return (
    <div>
      <label className="mb-1 block text-sm font-medium text-gray-700">{label}</label>
      <div className="flex items-center gap-4">
        <div
          className={`flex h-16 w-28 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-dashed bg-gray-50 ${error ? 'border-red-400' : 'border-gray-300'}`}
        >
          {preview ? <img src={preview} alt="" className="h-full w-full object-cover" /> : <ImagePlus size={20} className="text-gray-300" />}
        </div>
        <div className="flex flex-col gap-1.5">
          <input
            ref={inputRef}
            type="file"
            accept="image/*"
            onChange={onChange}
            aria-invalid={Boolean(error)}
            className="text-xs text-gray-500 file:mr-2 file:rounded-md file:border-0 file:bg-gray-100 file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-gray-700 hover:file:bg-gray-200"
          />
          {preview && (
            <button type="button" onClick={onClear} className="flex w-fit items-center gap-1 text-xs text-red-600 hover:underline">
              <X size={12} /> Remove image
            </button>
          )}
        </div>
      </div>
      {error ? (
        <p className="mt-1 text-xs text-red-600">{error}</p>
      ) : (
        <p className="mt-1 text-xs text-gray-500">JPG, PNG or WebP · up to 5 MB</p>
      )}
    </div>
  )
}

export function HeroSlideFormDrawer({ isOpen, onClose, slide }) {
  const isEditing = Boolean(slide)
  const createSlide = useCreateHeroSlide()
  const updateSlide = useUpdateHeroSlide()
  const toast = useToast()

  const [heroImageFile, setHeroImageFile] = useState(null)
  const [heroImagePreview, setHeroImagePreview] = useState(null)
  const [heroImageError, setHeroImageError] = useState(null)
  const heroImageRef = useRef(null)

  const [backgroundImageFile, setBackgroundImageFile] = useState(null)
  const [backgroundImagePreview, setBackgroundImagePreview] = useState(null)
  const [backgroundImageError, setBackgroundImageError] = useState(null)
  const backgroundImageRef = useRef(null)

  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors },
  } = useForm({ resolver: zodResolver(heroSlideSchema), defaultValues: emptyValues })

  useEffect(() => {
    if (!isOpen) return
    reset(slide ? valuesFromSlide(slide) : emptyValues)
    setHeroImageFile(null)
    setHeroImagePreview(slide?.hero_image_url ?? null)
    setHeroImageError(null)
    setBackgroundImageFile(null)
    setBackgroundImagePreview(slide?.background_image_url ?? null)
    setBackgroundImageError(null)
  }, [isOpen, slide, reset])

  // Rejects an oversized/non-image file at pick time rather than letting the
  // upload fail server-side, where the error has no input to render under.
  const pickImage = (setFile, setPreview, setFieldError, inputRef) => (e) => {
    const file = e.target.files?.[0]
    if (!file) return

    const problem = validateImageFile(file)
    if (problem) {
      setFieldError(problem)
      setFile(null)
      if (inputRef.current) inputRef.current.value = ''
      return
    }

    setFieldError(null)
    setFile(file)
    setPreview(URL.createObjectURL(file))
  }

  const clearImage = (setFile, setPreview, setFieldError, inputRef) => () => {
    setFile(null)
    setPreview(null)
    setFieldError(null)
    if (inputRef.current) inputRef.current.value = ''
  }

  const isPending = createSlide.isPending || updateSlide.isPending

  const onSubmit = (values) => {
    const payload = { ...values }
    if (heroImageFile) payload.hero_image = heroImageFile
    if (backgroundImageFile) payload.background_image = backgroundImageFile

    const onError = (error) => {
      const message = applyApiErrors(error, setError, FORM_FIELDS)
      if (message) toast.error(isEditing ? 'Update failed' : 'Create failed', message)
    }

    if (isEditing) {
      updateSlide.mutate(
        { uuid: slide.uuid, values: payload },
        {
          onSuccess: () => {
            toast.success('Slide updated', `"${values.heading}" has been saved.`)
            onClose()
          },
          onError,
        },
      )
    } else {
      createSlide.mutate(payload, {
        onSuccess: () => {
          toast.success('Slide created', `"${values.heading}" has been added.`)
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
      title={isEditing ? 'Edit Hero Slide' : 'New Hero Slide'}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose} disabled={isPending}>
            Cancel
          </Button>
          <Button onClick={handleSubmit(onSubmit)} isLoading={isPending}>
            {isEditing ? 'Save changes' : 'Create slide'}
          </Button>
        </div>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
        <ImagePicker
          label="Hero image"
          preview={heroImagePreview}
          error={heroImageError}
          onChange={pickImage(setHeroImageFile, setHeroImagePreview, setHeroImageError, heroImageRef)}
          onClear={clearImage(setHeroImageFile, setHeroImagePreview, setHeroImageError, heroImageRef)}
          inputRef={heroImageRef}
        />
        <ImagePicker
          label="Background image"
          preview={backgroundImagePreview}
          error={backgroundImageError}
          onChange={pickImage(setBackgroundImageFile, setBackgroundImagePreview, setBackgroundImageError, backgroundImageRef)}
          onClear={clearImage(setBackgroundImageFile, setBackgroundImagePreview, setBackgroundImageError, backgroundImageRef)}
          inputRef={backgroundImageRef}
        />

        <Input label="Badge Text" helperText="e.g. Luxury Redefined" error={errors.badge_text?.message} {...register('badge_text')} />

        <div className="grid grid-cols-2 gap-4">
          <Input label="Heading" error={errors.heading?.message} {...register('heading')} />
          <Input label="Highlighted Heading" error={errors.highlighted_heading?.message} {...register('highlighted_heading')} />
        </div>

        <Textarea label="Description" rows={3} error={errors.description?.message} {...register('description')} />

        <div className="grid grid-cols-2 gap-4">
          <Input label="Primary Button Text" error={errors.primary_button_text?.message} {...register('primary_button_text')} />
          <Input label="Primary Button Link" error={errors.primary_button_link?.message} {...register('primary_button_link')} />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <Input label="Secondary Button Text" error={errors.secondary_button_text?.message} {...register('secondary_button_text')} />
          <Input label="Secondary Button Link" error={errors.secondary_button_link?.message} {...register('secondary_button_link')} />
        </div>

        <Select label="Status" options={STATUS_OPTIONS} {...register('status')} />
      </form>
    </Drawer>
  )
}
