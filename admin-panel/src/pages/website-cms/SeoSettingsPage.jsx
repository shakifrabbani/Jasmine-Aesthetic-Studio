import { useEffect, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { ImagePlus, Pencil } from 'lucide-react'
import { Button, Card, Input, Textarea, Table, Skeleton, SkeletonTable } from '@/components/ui'
import { PageSeoFormDrawer } from '@/components/website-cms/PageSeoFormDrawer'
import { useSeoSettings, useUpdateSeoSettings } from '@/hooks/useSeoSettings'
import { usePageSeoList } from '@/hooks/usePageSeo'
import { useToast } from '@/hooks/useToast'
import { applyApiErrors } from '@/utils/applyApiErrors'

const seoSchema = z.object({
  site_title: z.string().max(255).or(z.literal('')),
  meta_description: z.string().max(500).or(z.literal('')),
  keywords: z.string().max(500).or(z.literal('')),
  robots_txt: z.string().or(z.literal('')),
  google_analytics_id: z.string().max(50).or(z.literal('')),
  google_search_console_code: z.string().max(255).or(z.literal('')),
})

function valuesFromSeo(seo) {
  return {
    site_title: seo.site_title ?? '',
    meta_description: seo.meta_description ?? '',
    keywords: seo.keywords ?? '',
    robots_txt: seo.robots_txt ?? '',
    google_analytics_id: seo.google_analytics_id ?? '',
    google_search_console_code: seo.google_search_console_code ?? '',
  }
}

function GlobalSeoForm() {
  const { data: seo, isLoading } = useSeoSettings()
  const updateSeo = useUpdateSeoSettings()
  const toast = useToast()

  const [ogImageFile, setOgImageFile] = useState(null)
  const [ogImagePreview, setOgImagePreview] = useState(null)
  const ogImageRef = useRef(null)

  const [faviconFile, setFaviconFile] = useState(null)
  const [faviconPreview, setFaviconPreview] = useState(null)
  const faviconRef = useRef(null)

  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors },
  } = useForm({ resolver: zodResolver(seoSchema), defaultValues: valuesFromSeo({}) })

  useEffect(() => {
    if (!seo) return
    reset(valuesFromSeo(seo))
    setOgImageFile(null)
    setOgImagePreview(seo.og_image_url ?? null)
    setFaviconFile(null)
    setFaviconPreview(seo.favicon_url ?? null)
  }, [seo, reset])

  const pickImage = (setFile, setPreview) => (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    setFile(file)
    setPreview(URL.createObjectURL(file))
  }

  const onSubmit = (values) => {
    const payload = { ...values }
    if (ogImageFile) payload.og_image = ogImageFile
    if (faviconFile) payload.favicon = faviconFile

    const onError = (error) => {
      const message = applyApiErrors(error, setError)
      if (message) toast.error('Update failed', message)
    }

    updateSeo.mutate(payload, {
      onSuccess: () => toast.success('SEO settings updated', 'Changes are now live on the public site.'),
      onError,
    })
  }

  if (isLoading) {
    return (
      <Card>
        <Card.Body className="space-y-4">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </Card.Body>
      </Card>
    )
  }

  return (
    <Card>
      <Card.Body className="space-y-4">
        <h2 className="text-base font-semibold text-gray-900">Global SEO</h2>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
          <div className="flex flex-wrap gap-6">
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">OG Image</label>
              <div className="flex items-center gap-3">
                <div className="flex h-16 w-28 items-center justify-center overflow-hidden rounded-lg border border-dashed border-gray-300 bg-gray-50">
                  {ogImagePreview ? <img src={ogImagePreview} alt="" className="h-full w-full object-cover" /> : <ImagePlus size={18} className="text-gray-300" />}
                </div>
                <input ref={ogImageRef} type="file" accept="image/*" onChange={pickImage(setOgImageFile, setOgImagePreview)} className="text-xs text-gray-500 file:mr-2 file:rounded-md file:border-0 file:bg-gray-100 file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-gray-700 hover:file:bg-gray-200" />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">Favicon</label>
              <div className="flex items-center gap-3">
                <div className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-lg border border-dashed border-gray-300 bg-gray-50">
                  {faviconPreview ? <img src={faviconPreview} alt="" className="h-full w-full object-contain" /> : <ImagePlus size={18} className="text-gray-300" />}
                </div>
                <input ref={faviconRef} type="file" accept="image/*" onChange={pickImage(setFaviconFile, setFaviconPreview)} className="text-xs text-gray-500 file:mr-2 file:rounded-md file:border-0 file:bg-gray-100 file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-gray-700 hover:file:bg-gray-200" />
              </div>
            </div>
          </div>

          <Input label="Site Title" error={errors.site_title?.message} {...register('site_title')} />
          <Textarea label="Meta Description" rows={2} error={errors.meta_description?.message} {...register('meta_description')} />
          <Input label="Keywords" helperText="Comma-separated" error={errors.keywords?.message} {...register('keywords')} />

          <div className="grid grid-cols-2 gap-4">
            <Input label="Google Analytics ID" error={errors.google_analytics_id?.message} {...register('google_analytics_id')} />
            <Input label="Google Search Console Code" error={errors.google_search_console_code?.message} {...register('google_search_console_code')} />
          </div>

          <Textarea label="robots.txt" rows={4} error={errors.robots_txt?.message} {...register('robots_txt')} />

          <div className="flex justify-end border-t border-gray-100 pt-4">
            <Button type="submit" isLoading={updateSeo.isPending}>
              Save changes
            </Button>
          </div>
        </form>
      </Card.Body>
    </Card>
  )
}

function PerPageSeoTable() {
  const { data: pages, isLoading } = usePageSeoList()
  const [editingPage, setEditingPage] = useState(null)

  return (
    <Card>
      <Card.Body className="space-y-4">
        <h2 className="text-base font-semibold text-gray-900">Per-Page SEO</h2>

        {isLoading ? (
          <SkeletonTable rows={5} columns={2} />
        ) : (
          <Table>
            <Table.Head>
              <Table.Row>
                <Table.HeaderCell>Page</Table.HeaderCell>
                <Table.HeaderCell>Title</Table.HeaderCell>
                <Table.HeaderCell className="text-right">Actions</Table.HeaderCell>
              </Table.Row>
            </Table.Head>
            <Table.Body>
              {(pages ?? []).map((page) => (
                <Table.Row key={page.page_key}>
                  <Table.Cell className="font-medium capitalize text-gray-900">{page.page_key}</Table.Cell>
                  <Table.Cell className="text-gray-500">{page.title || '—'}</Table.Cell>
                  <Table.Cell>
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => setEditingPage(page)}
                        className="rounded-md p-2 text-gray-500 hover:bg-gray-100 hover:text-gray-700"
                        aria-label={`Edit SEO for ${page.page_key}`}
                      >
                        <Pencil size={16} />
                      </button>
                    </div>
                  </Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        )}
      </Card.Body>

      <PageSeoFormDrawer isOpen={Boolean(editingPage)} onClose={() => setEditingPage(null)} page={editingPage} />
    </Card>
  )
}

export function SeoSettingsPage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold text-gray-900">SEO</h1>
        <p className="mt-1 text-sm text-gray-500">Global search/social defaults, plus per-page overrides</p>
      </div>

      <GlobalSeoForm />
      <PerPageSeoTable />
    </div>
  )
}
