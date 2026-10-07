import { useEffect, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { ImagePlus, X } from 'lucide-react'
import { Button, Card, Input, Textarea, Skeleton } from '@/components/ui'
import { FeatureItemsManager } from '@/components/website-cms/FeatureItemsManager'
import { useAboutContent, useUpdateAboutContent } from '@/hooks/useAboutContent'
import { useToast } from '@/hooks/useToast'
import { applyApiErrors } from '@/utils/applyApiErrors'

const aboutSchema = z.object({
  title: z.string().max(255).or(z.literal('')),
  subtitle: z.string().max(255).or(z.literal('')),
  description: z.string().max(5000).or(z.literal('')),
  years_experience: z.string().refine((v) => v === '' || (Number.isInteger(Number(v)) && Number(v) >= 0), 'Enter a whole number'),
  happy_clients: z.string().refine((v) => v === '' || (Number.isInteger(Number(v)) && Number(v) >= 0), 'Enter a whole number'),
  expert_staff: z.string().refine((v) => v === '' || (Number.isInteger(Number(v)) && Number(v) >= 0), 'Enter a whole number'),
  services_count: z.string().refine((v) => v === '' || (Number.isInteger(Number(v)) && Number(v) >= 0), 'Enter a whole number'),
})

function valuesFromContent(content) {
  return {
    title: content.title ?? '',
    subtitle: content.subtitle ?? '',
    description: content.description ?? '',
    years_experience: content.years_experience !== null ? String(content.years_experience) : '',
    happy_clients: content.happy_clients !== null ? String(content.happy_clients) : '',
    expert_staff: content.expert_staff !== null ? String(content.expert_staff) : '',
    services_count: content.services_count !== null ? String(content.services_count) : '',
  }
}

export function AboutPage() {
  const { data: content, isLoading } = useAboutContent()
  const updateAboutContent = useUpdateAboutContent()
  const toast = useToast()

  const [newImages, setNewImages] = useState([]) // { file, preview }[]
  const [removedPaths, setRemovedPaths] = useState([])
  const fileInputRef = useRef(null)

  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors },
  } = useForm({ resolver: zodResolver(aboutSchema), defaultValues: valuesFromContent({}) })

  useEffect(() => {
    if (!content) return
    reset(valuesFromContent(content))
    setNewImages([])
    setRemovedPaths([])
  }, [content, reset])

  const existingImages = (content?.images ?? []).filter((img) => !removedPaths.includes(img.path))

  const handleFilesChosen = (e) => {
    const chosen = Array.from(e.target.files ?? [])
    if (chosen.length === 0) return
    setNewImages((prev) => [...prev, ...chosen.map((file) => ({ file, preview: URL.createObjectURL(file) }))])
    e.target.value = ''
  }

  const removeNewImage = (index) => {
    setNewImages((prev) => {
      const next = [...prev]
      URL.revokeObjectURL(next[index].preview)
      next.splice(index, 1)
      return next
    })
  }

  const removeExistingImage = (path) => setRemovedPaths((prev) => [...prev, path])

  const onSubmit = (values) => {
    const onError = (error) => {
      const message = applyApiErrors(error, setError)
      if (message) toast.error('Update failed', message)
    }

    updateAboutContent.mutate(
      { values, newImages: newImages.map((i) => i.file), removeImages: removedPaths },
      {
        onSuccess: () => toast.success('About page updated', 'Changes are now live on the public site.'),
        onError,
      },
    )
  }

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-48" />
        <Card>
          <Card.Body className="space-y-4">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-24 w-full" />
          </Card.Body>
        </Card>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold text-gray-900">About Page</h1>
        <p className="mt-1 text-sm text-gray-500">Content shown on the public website's About page</p>
      </div>

      <Card>
        <Card.Body className="space-y-5">
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">Images</label>
              <div className="flex flex-wrap gap-3">
                {existingImages.map((img) => (
                  <div key={img.path} className="group relative h-20 w-20 overflow-hidden rounded-lg bg-gray-100">
                    <img src={img.url} alt="" className="h-full w-full object-cover" />
                    <button
                      type="button"
                      onClick={() => removeExistingImage(img.path)}
                      className="absolute -right-1 -top-1 rounded-full bg-white p-1 text-gray-500 opacity-0 shadow-md ring-1 ring-gray-200 transition-opacity group-hover:opacity-100 hover:text-red-600"
                      aria-label="Remove image"
                    >
                      <X size={12} />
                    </button>
                  </div>
                ))}
                {newImages.map((img, index) => (
                  <div key={index} className="group relative h-20 w-20 overflow-hidden rounded-lg bg-gray-100">
                    <img src={img.preview} alt="" className="h-full w-full object-cover" />
                    <button
                      type="button"
                      onClick={() => removeNewImage(index)}
                      className="absolute -right-1 -top-1 rounded-full bg-white p-1 text-gray-500 opacity-0 shadow-md ring-1 ring-gray-200 transition-opacity group-hover:opacity-100 hover:text-red-600"
                      aria-label="Remove image"
                    >
                      <X size={12} />
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex h-20 w-20 items-center justify-center rounded-lg border-2 border-dashed border-gray-300 text-gray-400 hover:border-primary hover:text-primary"
                  aria-label="Add image"
                >
                  <ImagePlus size={20} />
                </button>
                <input ref={fileInputRef} type="file" accept="image/*" multiple onChange={handleFilesChosen} className="hidden" />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <Input label="Title" error={errors.title?.message} {...register('title')} />
              <Input label="Subtitle" error={errors.subtitle?.message} {...register('subtitle')} />
            </div>

            <Textarea label="Description" rows={5} error={errors.description?.message} {...register('description')} />

            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              <Input label="Years Experience" type="number" min="0" error={errors.years_experience?.message} {...register('years_experience')} />
              <Input label="Happy Clients" type="number" min="0" error={errors.happy_clients?.message} {...register('happy_clients')} />
              <Input label="Expert Staff" type="number" min="0" error={errors.expert_staff?.message} {...register('expert_staff')} />
              <Input label="Services" type="number" min="0" error={errors.services_count?.message} {...register('services_count')} />
            </div>

            <div className="flex justify-end border-t border-gray-100 pt-4">
              <Button type="submit" isLoading={updateAboutContent.isPending}>
                Save changes
              </Button>
            </div>
          </form>
        </Card.Body>
      </Card>

      <FeatureItemsManager group="about" title="Features" itemLabel="Feature" />
    </div>
  )
}
