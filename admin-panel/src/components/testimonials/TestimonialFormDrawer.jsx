import { useEffect, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { ImagePlus, X } from 'lucide-react'
import { Drawer } from '@/components/ui/Drawer'
import { Button, Select, Textarea, Checkbox, Input } from '@/components/ui'
import { useCreateTestimonial, useUpdateTestimonial } from '@/hooks/useTestimonials'
import { useCustomersList } from '@/hooks/useCustomers'
import { useToast } from '@/hooks/useToast'
import { applyApiErrors } from '@/utils/applyApiErrors'

// Small dataset (dozens, not thousands) — same reasoning as
// AppointmentFormDrawer's customer/service/staff selects.
const LOOKUP_PARAMS = { per_page: 100 }

const RATING_OPTIONS = [1, 2, 3, 4, 5].map((n) => ({ value: String(n), label: `${n} star${n > 1 ? 's' : ''}` }))

const STATUS_OPTIONS = [
  { value: 'pending', label: 'Pending' },
  { value: 'approved', label: 'Approved' },
  { value: 'rejected', label: 'Rejected' },
]

const testimonialSchema = z.object({
  customer_uuid: z.string().min(1, 'Select a customer'),
  content: z.string().trim().min(1, 'Testimonial text is required').max(2000),
  rating: z.string().min(1, 'Select a rating'),
  position: z.string().max(255).or(z.literal('')),
  is_featured: z.boolean(),
  display_order: z.string().refine((v) => v === '' || (Number.isInteger(Number(v)) && Number(v) >= 0), 'Enter a whole number'),
  status: z.enum(['pending', 'approved', 'rejected']),
})

const emptyValues = {
  customer_uuid: '',
  content: '',
  rating: '5',
  position: '',
  is_featured: false,
  display_order: '',
  status: 'pending',
}

function valuesFromTestimonial(testimonial) {
  return {
    customer_uuid: testimonial.customer?.uuid ?? '',
    content: testimonial.content,
    rating: String(testimonial.rating),
    position: testimonial.position ?? '',
    is_featured: testimonial.is_featured,
    display_order: String(testimonial.display_order ?? 0),
    status: testimonial.status,
  }
}

export function TestimonialFormDrawer({ isOpen, onClose, testimonial }) {
  const isEditing = Boolean(testimonial)

  const createTestimonial = useCreateTestimonial()
  const updateTestimonial = useUpdateTestimonial()
  const { data: customersPage } = useCustomersList(LOOKUP_PARAMS)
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
  } = useForm({ resolver: zodResolver(testimonialSchema), defaultValues: emptyValues })

  useEffect(() => {
    if (!isOpen) return
    reset(testimonial ? valuesFromTestimonial(testimonial) : emptyValues)
    setImageFile(null)
    setImagePreview(testimonial?.image_url ?? null)
  }, [isOpen, testimonial, reset])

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

  const isPending = createTestimonial.isPending || updateTestimonial.isPending

  const onSubmit = (values) => {
    const payload = imageFile ? { ...values, image: imageFile } : values

    const onError = (error) => {
      const message = applyApiErrors(error, setError)
      if (message) toast.error(isEditing ? 'Update failed' : 'Create failed', message)
    }

    if (isEditing) {
      updateTestimonial.mutate(
        { uuid: testimonial.uuid, values: payload },
        {
          onSuccess: () => {
            toast.success('Testimonial updated')
            onClose()
          },
          onError,
        },
      )
    } else {
      createTestimonial.mutate(payload, {
        onSuccess: () => {
          toast.success('Testimonial added')
          onClose()
        },
        onError,
      })
    }
  }

  const customerOptions = (customersPage?.data ?? []).map((c) => ({ value: c.uuid, label: `${c.name} — ${c.phone}` }))

  return (
    <Drawer
      isOpen={isOpen}
      onClose={onClose}
      title={isEditing ? 'Edit Testimonial' : 'New Testimonial'}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose} disabled={isPending}>
            Cancel
          </Button>
          <Button onClick={handleSubmit(onSubmit)} isLoading={isPending}>
            {isEditing ? 'Save changes' : 'Add testimonial'}
          </Button>
        </div>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
        <div>
          <label className="mb-1 block text-sm font-medium text-gray-700">Photo (optional)</label>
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

        <Select
          label="Customer"
          placeholder="Select a customer"
          options={customerOptions}
          error={errors.customer_uuid?.message}
          {...register('customer_uuid')}
        />

        <Textarea label="Testimonial" rows={4} error={errors.content?.message} {...register('content')} />

        <Input
          label="Position"
          helperText='e.g. "Regular Client" or "CEO, Acme Co." (optional)'
          error={errors.position?.message}
          {...register('position')}
        />

        <div className="grid grid-cols-2 gap-4">
          <Select label="Rating" options={RATING_OPTIONS} error={errors.rating?.message} {...register('rating')} />
          <Select label="Status" options={STATUS_OPTIONS} {...register('status')} />
        </div>

        <Input
          label="Display Order"
          type="number"
          min="0"
          helperText="Lower numbers appear first"
          error={errors.display_order?.message}
          {...register('display_order')}
        />

        <Checkbox label="Featured testimonial" {...register('is_featured')} />
      </form>
    </Drawer>
  )
}
