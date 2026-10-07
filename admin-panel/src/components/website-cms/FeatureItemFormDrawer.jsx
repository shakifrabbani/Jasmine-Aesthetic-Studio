import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Drawer } from '@/components/ui/Drawer'
import { Button, Input, Textarea, Select } from '@/components/ui'
import { useCreateFeatureItem, useUpdateFeatureItem } from '@/hooks/useFeatureItems'
import { useToast } from '@/hooks/useToast'
import { applyApiErrors } from '@/utils/applyApiErrors'

const STATUS_OPTIONS = [
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' },
]

const featureItemSchema = z.object({
  icon: z.string().max(100).or(z.literal('')),
  title: z.string().trim().min(1, 'Title is required').max(255),
  description: z.string().max(1000).or(z.literal('')),
  status: z.enum(['active', 'inactive']),
})

const emptyValues = { icon: '', title: '', description: '', status: 'active' }

function valuesFromItem(item) {
  return {
    icon: item.icon ?? '',
    title: item.title,
    description: item.description ?? '',
    status: item.status,
  }
}

/** `group` ('about' | 'why_choose_us') is fixed by the parent page, not editable here. */
export function FeatureItemFormDrawer({ isOpen, onClose, item, group, itemLabel = 'Item' }) {
  const isEditing = Boolean(item)
  const createItem = useCreateFeatureItem()
  const updateItem = useUpdateFeatureItem()
  const toast = useToast()

  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors },
  } = useForm({ resolver: zodResolver(featureItemSchema), defaultValues: emptyValues })

  useEffect(() => {
    if (!isOpen) return
    reset(item ? valuesFromItem(item) : emptyValues)
  }, [isOpen, item, reset])

  const isPending = createItem.isPending || updateItem.isPending

  const onSubmit = (values) => {
    const payload = { ...values, group }
    const onError = (error) => {
      const message = applyApiErrors(error, setError)
      if (message) toast.error(isEditing ? 'Update failed' : 'Create failed', message)
    }

    if (isEditing) {
      updateItem.mutate(
        { uuid: item.uuid, values: payload },
        {
          onSuccess: () => {
            toast.success(`${itemLabel} updated`, `"${values.title}" has been saved.`)
            onClose()
          },
          onError,
        },
      )
    } else {
      createItem.mutate(payload, {
        onSuccess: () => {
          toast.success(`${itemLabel} added`, `"${values.title}" has been added.`)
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
      title={isEditing ? `Edit ${itemLabel}` : `New ${itemLabel}`}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose} disabled={isPending}>
            Cancel
          </Button>
          <Button onClick={handleSubmit(onSubmit)} isLoading={isPending}>
            {isEditing ? 'Save changes' : 'Create'}
          </Button>
        </div>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
        <Input
          label="Icon"
          helperText="A Lucide icon name, e.g. sparkles, award, heart"
          error={errors.icon?.message}
          {...register('icon')}
        />
        <Input label="Title" error={errors.title?.message} {...register('title')} />
        <Textarea label="Description" rows={3} error={errors.description?.message} {...register('description')} />
        <Select label="Status" options={STATUS_OPTIONS} {...register('status')} />
      </form>
    </Drawer>
  )
}
