import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Drawer } from '@/components/ui/Drawer'
import { Button, Input, Select, Textarea, Checkbox } from '@/components/ui'
import { useCreateFaq, useUpdateFaq } from '@/hooks/useFaqs'
import { useToast } from '@/hooks/useToast'
import { applyApiErrors } from '@/utils/applyApiErrors'

const STATUS_OPTIONS = [
  { value: 'draft', label: 'Draft' },
  { value: 'published', label: 'Published' },
  { value: 'archived', label: 'Archived' },
]

const faqSchema = z.object({
  question: z.string().trim().min(1, 'Question is required').max(500),
  answer: z.string().trim().min(1, 'Answer is required').max(5000),
  category: z.string().trim().max(255).or(z.literal('')),
  status: z.enum(['draft', 'published', 'archived']),
  is_featured: z.boolean(),
})

const emptyValues = { question: '', answer: '', category: '', status: 'draft', is_featured: false }

function valuesFromFaq(faq) {
  return {
    question: faq.question,
    answer: faq.answer,
    category: faq.category ?? '',
    status: faq.status,
    is_featured: faq.is_featured,
  }
}

export function FaqFormDrawer({ isOpen, onClose, faq }) {
  const isEditing = Boolean(faq)
  const createFaq = useCreateFaq()
  const updateFaq = useUpdateFaq()
  const toast = useToast()

  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors },
  } = useForm({ resolver: zodResolver(faqSchema), defaultValues: emptyValues })

  useEffect(() => {
    if (!isOpen) return
    reset(faq ? valuesFromFaq(faq) : emptyValues)
  }, [isOpen, faq, reset])

  const isPending = createFaq.isPending || updateFaq.isPending

  const onSubmit = (values) => {
    const onError = (error) => {
      const message = applyApiErrors(error, setError)
      if (message) toast.error(isEditing ? 'Update failed' : 'Create failed', message)
    }

    if (isEditing) {
      updateFaq.mutate(
        { uuid: faq.uuid, values },
        {
          onSuccess: () => {
            toast.success('FAQ updated', 'The question has been saved.')
            onClose()
          },
          onError,
        },
      )
    } else {
      createFaq.mutate(values, {
        onSuccess: () => {
          toast.success('FAQ created', 'The question has been added.')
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
      title={isEditing ? 'Edit FAQ' : 'New FAQ'}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose} disabled={isPending}>
            Cancel
          </Button>
          <Button onClick={handleSubmit(onSubmit)} isLoading={isPending}>
            {isEditing ? 'Save changes' : 'Create FAQ'}
          </Button>
        </div>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
        <Input label="Question" error={errors.question?.message} {...register('question')} />
        <Textarea label="Answer" rows={5} error={errors.answer?.message} {...register('answer')} />
        <Input label="Category" helperText="Optional — groups related questions." error={errors.category?.message} {...register('category')} />
        <Select label="Status" options={STATUS_OPTIONS} {...register('status')} />
        <Checkbox label="Featured" {...register('is_featured')} />
      </form>
    </Drawer>
  )
}
