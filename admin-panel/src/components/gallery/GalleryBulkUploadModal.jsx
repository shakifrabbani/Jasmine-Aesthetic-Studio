import { useRef, useState } from 'react'
import { UploadCloud, X } from 'lucide-react'
import { Modal } from '@/components/ui/Modal'
import { Button, Select, Checkbox } from '@/components/ui'
import { useBulkUploadGallery, useGalleryCategories } from '@/hooks/useGallery'
import { useToast } from '@/hooks/useToast'

const STATUS_OPTIONS = [
  { value: 'draft', label: 'Draft' },
  { value: 'published', label: 'Published' },
  { value: 'archived', label: 'Archived' },
]

// Mirrors GalleryService::titleFromFilename() server-side — shown so the
// admin can see, before uploading, what title each photo will get (no
// per-file title field; see the bulk-upload modal's whole reason for being).
function titleFromFilename(file) {
  const base = file.name.replace(/\.[^/.]+$/, '')
  const spaced = base.replace(/[-_]+/g, ' ').trim()
  return spaced ? spaced.replace(/\w\S*/g, (w) => w[0].toUpperCase() + w.slice(1).toLowerCase()) : 'Untitled'
}

export function GalleryBulkUploadModal({ isOpen, onClose }) {
  const fileInputRef = useRef(null)
  const toast = useToast()

  const [files, setFiles] = useState([]) // { file, preview }[]
  const [category, setCategory] = useState('')
  const [status, setStatus] = useState('draft')
  const [isFeatured, setIsFeatured] = useState(false)

  const { data: categories } = useGalleryCategories()
  const bulkUpload = useBulkUploadGallery()

  const reset = () => {
    files.forEach((f) => URL.revokeObjectURL(f.preview))
    setFiles([])
    setCategory('')
    setStatus('draft')
    setIsFeatured(false)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const handleClose = () => {
    reset()
    onClose()
  }

  const handleFilesChosen = (e) => {
    const chosen = Array.from(e.target.files ?? [])
    if (chosen.length === 0) return
    setFiles((prev) => [...prev, ...chosen.map((file) => ({ file, preview: URL.createObjectURL(file) }))])
    e.target.value = ''
  }

  const removeFile = (index) => {
    setFiles((prev) => {
      const next = [...prev]
      URL.revokeObjectURL(next[index].preview)
      next.splice(index, 1)
      return next
    })
  }

  const handleUpload = () => {
    if (files.length === 0 || !category.trim()) return

    bulkUpload.mutate(
      { images: files.map((f) => f.file), category: category.trim(), status, is_featured: isFeatured },
      {
        onSuccess: (created) => {
          toast.success('Photos uploaded', `${created.length} photo(s) added to the gallery.`)
          reset()
          onClose()
        },
        onError: () => toast.error('Upload failed', 'Please try again.'),
      },
    )
  }

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title="Bulk Upload Photos" size="lg">
      <div className="space-y-5">
        <div>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex w-full flex-col items-center gap-2 rounded-lg border-2 border-dashed border-gray-300 px-4 py-8 text-gray-500 hover:border-primary hover:text-primary"
          >
            <UploadCloud size={28} />
            <span className="text-sm font-medium">Click to choose photos</span>
            <span className="text-xs text-gray-400">You can select multiple files at once</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            multiple
            onChange={handleFilesChosen}
            className="hidden"
          />
        </div>

        {files.length > 0 && (
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
            {files.map((f, i) => (
              <div key={i} className="group relative">
                <div className="aspect-square overflow-hidden rounded-lg bg-gray-100">
                  <img src={f.preview} alt="" className="h-full w-full object-cover" />
                </div>
                <p className="mt-1 truncate text-xs text-gray-500" title={titleFromFilename(f.file)}>
                  {titleFromFilename(f.file)}
                </p>
                <button
                  type="button"
                  onClick={() => removeFile(i)}
                  className="absolute -right-1.5 -top-1.5 rounded-full bg-white p-1 text-gray-500 opacity-0 shadow-md ring-1 ring-gray-200 transition-opacity group-hover:opacity-100 hover:text-red-600"
                  aria-label={`Remove ${f.file.name}`}
                >
                  <X size={12} />
                </button>
              </div>
            ))}
          </div>
        )}

        <Select
          label="Category"
          placeholder="Select a category…"
          options={(categories ?? []).map((c) => ({ value: c, label: c }))}
          value={category}
          onChange={(e) => setCategory(e.target.value)}
        />

        <Select label="Status" options={STATUS_OPTIONS} value={status} onChange={(e) => setStatus(e.target.value)} />

        <Checkbox
          label="Mark all as featured"
          checked={isFeatured}
          onChange={(e) => setIsFeatured(e.target.checked)}
        />
      </div>

      <div className="mt-6 flex justify-end gap-2 border-t border-gray-100 pt-4">
        <Button variant="outline" onClick={handleClose} disabled={bulkUpload.isPending}>
          Cancel
        </Button>
        <Button
          onClick={handleUpload}
          disabled={files.length === 0 || !category.trim()}
          isLoading={bulkUpload.isPending}
        >
          Upload {files.length > 0 ? `${files.length} photo(s)` : ''}
        </Button>
      </div>
    </Modal>
  )
}
