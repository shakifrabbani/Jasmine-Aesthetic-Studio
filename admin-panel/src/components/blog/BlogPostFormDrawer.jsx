import { useEffect, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { ImagePlus, X, ImageIcon } from 'lucide-react'
import { Drawer } from '@/components/ui/Drawer'
import { Button, Input, Textarea, RichTextEditor, DatePicker, Select, Checkbox } from '@/components/ui'
import { MediaPicker } from '@/components/media/MediaPicker'
import { useCreateBlogPost, useUpdateBlogPost } from '@/hooks/useBlogPosts'
import { useBlogCategoriesList } from '@/hooks/useBlogCategories'
import { useAllBlogTags } from '@/hooks/useBlogTags'
import { useToast } from '@/hooks/useToast'
import { applyApiErrors } from '@/utils/applyApiErrors'
import { slugify } from '@/utils/slugify'

const STATUS_OPTIONS = [
  { value: 'draft', label: 'Draft' },
  { value: 'published', label: 'Published' },
  { value: 'scheduled', label: 'Scheduled' },
]

const postSchema = z
  .object({
    title: z.string().trim().min(1, 'Title is required').max(255),
    slug: z
      .string()
      .trim()
      .max(255)
      .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Use lowercase letters, numbers, and hyphens only')
      .or(z.literal('')),
    excerpt: z.string().max(500).or(z.literal('')),
    category_uuid: z.string(),
    status: z.enum(['draft', 'published', 'scheduled']),
    publish_date: z.string(),
    seo_title: z.string().max(255).or(z.literal('')),
    seo_description: z.string().max(500).or(z.literal('')),
    seo_keywords: z.string().max(500).or(z.literal('')),
    canonical_url: z.string().max(255).or(z.literal('')),
    og_title: z.string().max(255).or(z.literal('')),
    og_description: z.string().max(500).or(z.literal('')),
    is_featured: z.boolean(),
    display_order: z.string().refine((v) => v === '' || (Number.isInteger(Number(v)) && Number(v) >= 0), 'Enter a whole number'),
  })
  .refine((data) => data.status !== 'scheduled' || data.publish_date, {
    message: 'A publish date is required for scheduled posts',
    path: ['publish_date'],
  })

const emptyValues = {
  title: '',
  slug: '',
  excerpt: '',
  category_uuid: '',
  status: 'draft',
  publish_date: '',
  seo_title: '',
  seo_description: '',
  seo_keywords: '',
  canonical_url: '',
  og_title: '',
  og_description: '',
  is_featured: false,
  display_order: '',
}

function valuesFromPost(post) {
  return {
    title: post.title,
    slug: post.slug ?? '',
    excerpt: post.excerpt ?? '',
    category_uuid: post.category?.uuid ?? '',
    status: post.status,
    publish_date: post.publish_date ? post.publish_date.slice(0, 16) : '',
    seo_title: post.seo_title ?? '',
    seo_description: post.seo_description ?? '',
    seo_keywords: post.seo_keywords ?? '',
    canonical_url: post.canonical_url ?? '',
    og_title: post.og_title ?? '',
    og_description: post.og_description ?? '',
    is_featured: post.is_featured,
    display_order: String(post.display_order ?? 0),
  }
}

function ImagePickerField({ label, preview, onFileChange, onClear, onPickFromLibrary, inputRef }) {
  return (
    <div>
      <label className="mb-1 block text-sm font-medium text-gray-700">{label}</label>
      <div className="flex items-center gap-4">
        <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-dashed border-gray-300 bg-gray-50">
          {preview ? <img src={preview} alt="" className="h-full w-full object-cover" /> : <ImagePlus size={22} className="text-gray-300" />}
        </div>
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center gap-2">
            <input ref={inputRef} type="file" accept="image/*" onChange={onFileChange} className="hidden" />
            <Button type="button" size="sm" variant="outline" onClick={() => inputRef.current?.click()}>
              Upload
            </Button>
            <Button type="button" size="sm" variant="outline" leadingIcon={ImageIcon} onClick={onPickFromLibrary}>
              From Library
            </Button>
          </div>
          {preview && (
            <button type="button" onClick={onClear} className="flex w-fit items-center gap-1 text-xs text-red-600 hover:underline">
              <X size={12} /> Remove
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

export function BlogPostFormDrawer({ isOpen, onClose, post }) {
  const isEditing = Boolean(post)

  const createPost = useCreateBlogPost()
  const updatePost = useUpdateBlogPost()
  const { data: categoriesPage } = useBlogCategoriesList({ per_page: 100 })
  const { data: allTags } = useAllBlogTags()
  const toast = useToast()

  const [content, setContent] = useState('')
  const [tagNames, setTagNames] = useState([])
  const [tagDraft, setTagDraft] = useState('')

  const [featuredImageFile, setFeaturedImageFile] = useState(null)
  const [featuredImagePath, setFeaturedImagePath] = useState(null)
  const [featuredImagePreview, setFeaturedImagePreview] = useState(null)
  const [ogImageFile, setOgImageFile] = useState(null)
  const [ogImagePath, setOgImagePath] = useState(null)
  const [ogImagePreview, setOgImagePreview] = useState(null)
  const [pickerTarget, setPickerTarget] = useState(null) // 'featured' | 'og' | null

  const [slugTouched, setSlugTouched] = useState(false)
  const featuredInputRef = useRef(null)
  const ogInputRef = useRef(null)

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    setError,
    reset,
    formState: { errors },
  } = useForm({ resolver: zodResolver(postSchema), defaultValues: emptyValues })

  const title = watch('title')
  const status = watch('status')

  useEffect(() => {
    if (!isOpen) return
    reset(post ? valuesFromPost(post) : emptyValues)
    setContent(post?.content ?? '')
    setTagNames((post?.tags ?? []).map((t) => t.name))
    setTagDraft('')
    setFeaturedImageFile(null)
    setFeaturedImagePath(post?.featured_image_path ?? null)
    setFeaturedImagePreview(post?.featured_image_url ?? null)
    setOgImageFile(null)
    setOgImagePath(post?.og_image_path ?? null)
    setOgImagePreview(post?.og_image_url ?? null)
    setSlugTouched(isEditing)
  }, [isOpen, post, isEditing, reset])

  useEffect(() => {
    if (isEditing || slugTouched) return
    setValue('slug', slugify(title || ''))
  }, [title, isEditing, slugTouched, setValue])

  const addTag = () => {
    const text = tagDraft.trim()
    if (!text || tagNames.includes(text)) return
    setTagNames((prev) => [...prev, text])
    setTagDraft('')
  }

  const removeTag = (name) => setTagNames((prev) => prev.filter((t) => t !== name))

  // MediaPicker returns the picked media resource; we need its stored
  // *path*, not the resource itself — the resource only exposes the full
  // URL (image_url-style), so derive the relative path the same way the
  // backend originally produced it: strip the disk's public base URL.
  const pathFromMedia = (media) => {
    const url = media.url
    const marker = '/storage/'
    const idx = url.indexOf(marker)
    return idx === -1 ? url : url.slice(idx + marker.length)
  }

  const onMediaSelected = (media) => {
    const path = pathFromMedia(media)
    if (pickerTarget === 'featured') {
      setFeaturedImageFile(null)
      setFeaturedImagePath(path)
      setFeaturedImagePreview(media.url)
    } else if (pickerTarget === 'og') {
      setOgImageFile(null)
      setOgImagePath(path)
      setOgImagePreview(media.url)
    }
    setPickerTarget(null)
  }

  const isPending = createPost.isPending || updatePost.isPending

  const onSubmit = (values) => {
    const payload = {
      ...values,
      content,
      tag_names: tagNames,
      publish_date: values.publish_date ? values.publish_date.replace('T', ' ') + ':00' : '',
      ...(featuredImageFile ? { featured_image: featuredImageFile } : { featured_image_path: featuredImagePath }),
      ...(ogImageFile ? { og_image: ogImageFile } : { og_image_path: ogImagePath }),
    }

    const onError = (error) => {
      const message = applyApiErrors(error, setError)
      if (message) toast.error(isEditing ? 'Update failed' : 'Create failed', message)
    }

    if (isEditing) {
      updatePost.mutate(
        { uuid: post.uuid, values: payload },
        {
          onSuccess: () => {
            toast.success('Post updated', `"${values.title}" has been saved.`)
            onClose()
          },
          onError,
        },
      )
    } else {
      createPost.mutate(payload, {
        onSuccess: () => {
          toast.success('Post created', `"${values.title}" has been added.`)
          onClose()
        },
        onError,
      })
    }
  }

  const categories = categoriesPage?.data ?? []

  return (
    <Drawer
      isOpen={isOpen}
      onClose={onClose}
      title={isEditing ? 'Edit Post' : 'New Post'}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose} disabled={isPending}>
            Cancel
          </Button>
          <Button onClick={handleSubmit(onSubmit)} isLoading={isPending}>
            {isEditing ? 'Save changes' : 'Create post'}
          </Button>
        </div>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
        {isEditing && post.author?.name && (
          <p className="text-xs text-gray-400">
            By <span className="font-medium text-gray-600">{post.author.name}</span>
          </p>
        )}

        <Input label="Title" error={errors.title?.message} {...register('title')} />
        <Input
          label="Slug"
          error={errors.slug?.message}
          helperText="Leave blank to auto-generate from the title."
          {...register('slug', { onChange: () => setSlugTouched(true) })}
        />
        <Textarea label="Excerpt" rows={2} error={errors.excerpt?.message} {...register('excerpt')} />
        <RichTextEditor label="Content" value={content} onChange={setContent} placeholder="Write the full post…" />

        <ImagePickerField
          label="Featured Image"
          preview={featuredImagePreview}
          inputRef={featuredInputRef}
          onFileChange={(e) => {
            const file = e.target.files?.[0]
            if (!file) return
            setFeaturedImageFile(file)
            setFeaturedImagePath(null)
            setFeaturedImagePreview(URL.createObjectURL(file))
          }}
          onClear={() => {
            setFeaturedImageFile(null)
            setFeaturedImagePath(null)
            setFeaturedImagePreview(null)
            if (featuredInputRef.current) featuredInputRef.current.value = ''
          }}
          onPickFromLibrary={() => setPickerTarget('featured')}
        />

        <div className="grid grid-cols-2 gap-4">
          <Select
            label="Category"
            placeholder="No category"
            options={categories.map((c) => ({ value: c.uuid, label: c.name }))}
            {...register('category_uuid')}
          />
          <Select label="Status" options={STATUS_OPTIONS} {...register('status')} />
        </div>

        {status === 'scheduled' && (
          <DatePicker
            label="Publish Date"
            type="datetime-local"
            error={errors.publish_date?.message}
            {...register('publish_date')}
          />
        )}
        {status !== 'scheduled' && (
          <DatePicker label="Publish Date" type="datetime-local" helperText="Optional" {...register('publish_date')} />
        )}

        <div>
          <label className="mb-1 block text-sm font-medium text-gray-700">Tags</label>
          <div className="mb-2 flex flex-wrap gap-1.5">
            {tagNames.map((name) => (
              <span key={name} className="flex items-center gap-1 rounded-full bg-primary-tint px-2.5 py-1 text-xs font-medium text-primary-hover">
                {name}
                <button type="button" onClick={() => removeTag(name)} aria-label={`Remove tag ${name}`}>
                  <X size={11} />
                </button>
              </span>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <Input
              value={tagDraft}
              onChange={(e) => setTagDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ',') {
                  e.preventDefault()
                  addTag()
                }
              }}
              list="blog-tag-suggestions"
              placeholder="Type a tag and press Enter"
              className="flex-1"
            />
            <Button type="button" variant="outline" size="sm" onClick={addTag}>
              Add
            </Button>
          </div>
          <datalist id="blog-tag-suggestions">
            {(allTags ?? []).map((t) => <option key={t.uuid} value={t.name} />)}
          </datalist>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <Checkbox label="Featured post" {...register('is_featured')} />
          <Input label="Display Order" type="number" min="0" error={errors.display_order?.message} {...register('display_order')} />
        </div>

        <div className="border-t border-gray-100 pt-4">
          <p className="mb-3 text-sm font-medium text-gray-700">SEO</p>
          <div className="space-y-4">
            <Input label="SEO Title" error={errors.seo_title?.message} {...register('seo_title')} />
            <Textarea label="SEO Description" rows={2} error={errors.seo_description?.message} {...register('seo_description')} />
            <Input label="SEO Keywords" helperText="Comma-separated" error={errors.seo_keywords?.message} {...register('seo_keywords')} />
            <Input label="Canonical URL" error={errors.canonical_url?.message} {...register('canonical_url')} />
          </div>
        </div>

        <div className="border-t border-gray-100 pt-4">
          <p className="mb-3 text-sm font-medium text-gray-700">Social Sharing</p>
          <div className="space-y-4">
            <Input label="OG Title" helperText="Falls back to SEO Title if left blank" error={errors.og_title?.message} {...register('og_title')} />
            <Textarea label="OG Description" rows={2} error={errors.og_description?.message} {...register('og_description')} />
            <ImagePickerField
              label="OG Image"
              preview={ogImagePreview}
              inputRef={ogInputRef}
              onFileChange={(e) => {
                const file = e.target.files?.[0]
                if (!file) return
                setOgImageFile(file)
                setOgImagePath(null)
                setOgImagePreview(URL.createObjectURL(file))
              }}
              onClear={() => {
                setOgImageFile(null)
                setOgImagePath(null)
                setOgImagePreview(null)
                if (ogInputRef.current) ogInputRef.current.value = ''
              }}
              onPickFromLibrary={() => setPickerTarget('og')}
            />
          </div>
        </div>
      </form>

      <MediaPicker isOpen={Boolean(pickerTarget)} onClose={() => setPickerTarget(null)} onSelect={onMediaSelected} />
    </Drawer>
  )
}
