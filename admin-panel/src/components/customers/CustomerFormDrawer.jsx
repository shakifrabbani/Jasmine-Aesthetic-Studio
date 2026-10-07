import { useEffect, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { ImagePlus, X } from 'lucide-react'
import { Drawer } from '@/components/ui/Drawer'
import { Button, Input, Textarea, Select } from '@/components/ui'
import { useCreateCustomer, useUpdateCustomer } from '@/hooks/useCustomers'
import { useToast } from '@/hooks/useToast'
import { applyApiErrors } from '@/utils/applyApiErrors'

const MEMBERSHIP_OPTIONS = [
  { value: 'none', label: 'None' },
  { value: 'bronze', label: 'Bronze' },
  { value: 'silver', label: 'Silver' },
  { value: 'gold', label: 'Gold' },
]

const GENDER_OPTIONS = [
  { value: '', label: 'Not specified' },
  { value: 'male', label: 'Male' },
  { value: 'female', label: 'Female' },
  { value: 'other', label: 'Other' },
]

const STATUS_OPTIONS = [
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' },
]

const customerSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(255),
  phone: z.string().trim().min(1, 'Phone is required').max(32),
  email: z.string().trim().email('Enter a valid email').or(z.literal('')),
  date_of_birth: z.string(),
  gender: z.string(),
  address: z.string().max(500).or(z.literal('')),
  city: z.string().max(255).or(z.literal('')),
  notes: z.string().max(2000).or(z.literal('')),
  membership_tier: z.enum(['none', 'bronze', 'silver', 'gold']),
  status: z.enum(['active', 'inactive']),
})

const emptyValues = {
  name: '',
  phone: '',
  email: '',
  date_of_birth: '',
  gender: '',
  address: '',
  city: '',
  notes: '',
  membership_tier: 'none',
  status: 'active',
}

function valuesFromCustomer(customer) {
  return {
    name: customer.name,
    phone: customer.phone,
    email: customer.email ?? '',
    date_of_birth: customer.date_of_birth ? customer.date_of_birth.slice(0, 10) : '',
    gender: customer.gender ?? '',
    address: customer.address ?? '',
    city: customer.city ?? '',
    notes: customer.notes ?? '',
    membership_tier: customer.membership_tier,
    status: customer.status ?? 'active',
  }
}

export function CustomerFormDrawer({ isOpen, onClose, customer }) {
  const isEditing = Boolean(customer)
  const createCustomer = useCreateCustomer()
  const updateCustomer = useUpdateCustomer()
  const toast = useToast()

  const [photoFile, setPhotoFile] = useState(null)
  const [photoPreview, setPhotoPreview] = useState(null)
  const fileInputRef = useRef(null)

  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors },
  } = useForm({ resolver: zodResolver(customerSchema), defaultValues: emptyValues })

  useEffect(() => {
    if (!isOpen) return
    reset(customer ? valuesFromCustomer(customer) : emptyValues)
    setPhotoFile(null)
    setPhotoPreview(customer?.profile_image_url ?? null)
  }, [isOpen, customer, reset])

  const handlePhotoChange = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    setPhotoFile(file)
    setPhotoPreview(URL.createObjectURL(file))
  }

  const clearPhoto = () => {
    setPhotoFile(null)
    setPhotoPreview(null)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const isPending = createCustomer.isPending || updateCustomer.isPending

  const onSubmit = (values) => {
    const payload = photoFile ? { ...values, profile_image: photoFile } : values
    const onError = (error) => {
      const message = applyApiErrors(error, setError)
      if (message) toast.error(isEditing ? 'Update failed' : 'Create failed', message)
    }

    if (isEditing) {
      updateCustomer.mutate(
        { uuid: customer.uuid, values: payload },
        {
          onSuccess: () => {
            toast.success('Customer updated', `"${values.name}" has been saved.`)
            onClose()
          },
          onError,
        },
      )
    } else {
      createCustomer.mutate(payload, {
        onSuccess: () => {
          toast.success('Customer added', `"${values.name}" has been added.`)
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
      title={isEditing ? 'Edit Customer' : 'New Customer'}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose} disabled={isPending}>
            Cancel
          </Button>
          <Button onClick={handleSubmit(onSubmit)} isLoading={isPending}>
            {isEditing ? 'Save changes' : 'Add customer'}
          </Button>
        </div>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
        <div>
          <label className="mb-1 block text-sm font-medium text-gray-700">Profile Image</label>
          <div className="flex items-center gap-4">
            <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-full border border-dashed border-gray-300 bg-gray-50">
              {photoPreview ? (
                <img src={photoPreview} alt="" className="h-full w-full object-cover" />
              ) : (
                <ImagePlus size={22} className="text-gray-300" />
              )}
            </div>
            <div className="flex flex-col gap-1.5">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handlePhotoChange}
                className="text-xs text-gray-500 file:mr-2 file:rounded-md file:border-0 file:bg-gray-100 file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-gray-700 hover:file:bg-gray-200"
              />
              {photoPreview && (
                <button type="button" onClick={clearPhoto} className="flex w-fit items-center gap-1 text-xs text-red-600 hover:underline">
                  <X size={12} /> Remove photo
                </button>
              )}
            </div>
          </div>
        </div>

        <Input label="Name" error={errors.name?.message} {...register('name')} />
        <div className="grid grid-cols-2 gap-4">
          <Input label="Phone" error={errors.phone?.message} {...register('phone')} />
          <Input label="Email" type="email" error={errors.email?.message} {...register('email')} />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <Input label="Date of Birth" type="date" error={errors.date_of_birth?.message} {...register('date_of_birth')} />
          <Select label="Gender" options={GENDER_OPTIONS} {...register('gender')} />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <Input label="Address" error={errors.address?.message} {...register('address')} />
          <Input label="City" error={errors.city?.message} {...register('city')} />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <Select label="Membership Tier" options={MEMBERSHIP_OPTIONS} {...register('membership_tier')} />
          <Select label="Status" options={STATUS_OPTIONS} {...register('status')} />
        </div>
        <Textarea label="Notes" rows={3} error={errors.notes?.message} {...register('notes')} />
      </form>
    </Drawer>
  )
}
