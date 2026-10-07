import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Drawer } from '@/components/ui/Drawer'
import { Button, Input } from '@/components/ui'
import { useCreateFooterLink, useUpdateFooterLink } from '@/hooks/useFooterLinks'
import { useToast } from '@/hooks/useToast'
import { applyApiErrors } from '@/utils/applyApiErrors'

const footerLinkSchema = z.object({
  label: z.string().trim().min(1, 'Label is required').max(100),
  url: z.string().trim().min(1, 'URL is required').max(255),
})

const emptyValues = { label: '', url: '' }

function valuesFromLink(link) {
  return { label: link.label, url: link.url }
}

/** `group` ('quick_links' | 'services_links') is fixed by the parent page, not editable here. */
export function FooterLinkFormDrawer({ isOpen, onClose, link, group }) {
  const isEditing = Boolean(link)
  const createLink = useCreateFooterLink()
  const updateLink = useUpdateFooterLink()
  const toast = useToast()

  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors },
  } = useForm({ resolver: zodResolver(footerLinkSchema), defaultValues: emptyValues })

  useEffect(() => {
    if (!isOpen) return
    reset(link ? valuesFromLink(link) : emptyValues)
  }, [isOpen, link, reset])

  const isPending = createLink.isPending || updateLink.isPending

  const onSubmit = (values) => {
    const payload = { ...values, group }
    const onError = (error) => {
      const message = applyApiErrors(error, setError)
      if (message) toast.error(isEditing ? 'Update failed' : 'Create failed', message)
    }

    if (isEditing) {
      updateLink.mutate(
        { uuid: link.uuid, values: payload },
        {
          onSuccess: () => {
            toast.success('Link updated', `"${values.label}" has been saved.`)
            onClose()
          },
          onError,
        },
      )
    } else {
      createLink.mutate(payload, {
        onSuccess: () => {
          toast.success('Link added', `"${values.label}" has been added.`)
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
      title={isEditing ? 'Edit Footer Link' : 'New Footer Link'}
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
        <Input label="Label" error={errors.label?.message} {...register('label')} />
        <Input label="URL" helperText="e.g. /about or /#contact" error={errors.url?.message} {...register('url')} />
      </form>
    </Drawer>
  )
}
