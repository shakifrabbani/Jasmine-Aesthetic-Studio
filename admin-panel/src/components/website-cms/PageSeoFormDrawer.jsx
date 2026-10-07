import { useEffect, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { ImagePlus } from 'lucide-react'
import { Drawer } from '@/components/ui/Drawer'
import { Button, Input, Textarea } from '@/components/ui'
import { useUpdatePageSeo } from '@/hooks/usePageSeo'
import { useToast } from '@/hooks/useToast'
import { applyApiErrors } from '@/utils/applyApiErrors'

const pageSeoSchema = z.object({
  title: z.string().max(255).or(z.literal('')),
  description: z.string().max(500).or(z.literal('')),
  canonical_url: z.string().max(255).or(z.literal('')),
  og_title: z.string().max(255).or(z.literal('')),
  og_description: z.string().max(500).or(z.literal('')),
})

function valuesFromPage(page) {
  return {
    title: page.title ?? '',
    description: page.description ?? '',
    canonical_url: page.canonical_url ?? '',
    og_title: page.og_title ?? '',
    og_description: page.og_description ?? '',
  }
}

export function PageSeoFormDrawer({ isOpen, onClose, page }) {
  const updatePage = useUpdatePageSeo()
  const toast = useToast()

  const [ogImageFile, setOgImageFile] = useState(null)
  const [ogImagePreview, setOgImagePreview] = useState(null)
  const fileInputRef = useRef(null)

  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors },
  } = useForm({ resolver: zodResolver(pageSeoSchema), defaultValues: valuesFromPage({}) })

  useEffect(() => {
    if (!isOpen || !page) return
    reset(valuesFromPage(page))
    setOgImageFile(null)
    setOgImagePreview(page.og_image_url ?? null)
  }, [isOpen, page, reset])

  const handleImageChange = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    setOgImageFile(file)
    setOgImagePreview(URL.createObjectURL(file))
  }

  const onSubmit = (values) => {
    const payload = ogImageFile ? { ...values, og_image: ogImageFile } : values
    const onError = (error) => {
      const message = applyApiErrors(error, setError)
      if (message) toast.error('Update failed', message)
    }

    updatePage.mutate(
      { pageKey: page.page_key, values: payload },
      {
        onSuccess: () => {
          toast.success('Page SEO updated', `"${page.page_key}" has been saved.`)
          onClose()
        },
        onError,
      },
    )
  }

  return (
    <Drawer
      isOpen={isOpen}
      onClose={onClose}
      title={page ? `SEO — ${page.page_key}` : 'Page SEO'}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose} disabled={updatePage.isPending}>
            Cancel
          </Button>
          <Button onClick={handleSubmit(onSubmit)} isLoading={updatePage.isPending}>
            Save changes
          </Button>
        </div>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
        <Input label="Title" error={errors.title?.message} {...register('title')} />
        <Textarea label="Meta Description" rows={2} error={errors.description?.message} {...register('description')} />
        <Input label="Canonical URL" error={errors.canonical_url?.message} {...register('canonical_url')} />
        <Input label="OG Title" error={errors.og_title?.message} {...register('og_title')} />
        <Textarea label="OG Description" rows={2} error={errors.og_description?.message} {...register('og_description')} />

        <div>
          <label className="mb-1 block text-sm font-medium text-gray-700">OG Image</label>
          <div className="flex items-center gap-4">
            <div className="flex h-16 w-28 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-dashed border-gray-300 bg-gray-50">
              {ogImagePreview ? <img src={ogImagePreview} alt="" className="h-full w-full object-cover" /> : <ImagePlus size={20} className="text-gray-300" />}
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleImageChange}
              className="text-xs text-gray-500 file:mr-2 file:rounded-md file:border-0 file:bg-gray-100 file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-gray-700 hover:file:bg-gray-200"
            />
          </div>
        </div>
      </form>
    </Drawer>
  )
}
