import { useRef, useState } from 'react'
import { UploadCloud, X } from 'lucide-react'
import { Modal } from '@/components/ui/Modal'
import { Button, Select } from '@/components/ui'
import { useUploadMultipleMedia } from '@/hooks/useMedia'
import { useMediaFoldersList } from '@/hooks/useMediaFolders'
import { useToast } from '@/hooks/useToast'

/** Shared by the standalone Media Library page and MediaPicker's "Upload new" tab. */
export function MediaUploadModal({ isOpen, onClose, defaultFolderUuid, onUploaded }) {
  const fileInputRef = useRef(null)
  const toast = useToast()

  const [files, setFiles] = useState([]) // { file, preview }[]
  const [folderUuid, setFolderUuid] = useState(defaultFolderUuid ?? '')

  const { data: folders } = useMediaFoldersList()
  const uploadMultiple = useUploadMultipleMedia()

  const reset = () => {
    files.forEach((f) => URL.revokeObjectURL(f.preview))
    setFiles([])
    setFolderUuid(defaultFolderUuid ?? '')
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
    if (files.length === 0) return

    uploadMultiple.mutate(
      { files: files.map((f) => f.file), folderUuid: folderUuid || undefined },
      {
        onSuccess: (uploaded) => {
          toast.success('Media uploaded', `${uploaded.length} file(s) added to the library.`)
          onUploaded?.(uploaded)
          reset()
          onClose()
        },
        onError: () => toast.error('Upload failed', 'Please check the file types (JPG, JPEG, PNG, WEBP only) and try again.'),
      },
    )
  }

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title="Upload Media" size="lg">
      <div className="space-y-5">
        <div>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex w-full flex-col items-center gap-2 rounded-lg border-2 border-dashed border-gray-300 px-4 py-8 text-gray-500 hover:border-primary hover:text-primary"
          >
            <UploadCloud size={28} />
            <span className="text-sm font-medium">Click to choose images</span>
            <span className="text-xs text-gray-400">JPG, JPEG, PNG, or WEBP — up to 5MB each, 20 at a time</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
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
                <p className="mt-1 truncate text-xs text-gray-500">{f.file.name}</p>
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
          label="Folder"
          options={[{ value: '', label: 'Unfiled' }, ...(folders ?? []).map((f) => ({ value: f.uuid, label: f.name }))]}
          value={folderUuid}
          onChange={(e) => setFolderUuid(e.target.value)}
        />
      </div>

      <div className="mt-6 flex justify-end gap-2 border-t border-gray-100 pt-4">
        <Button variant="outline" onClick={handleClose} disabled={uploadMultiple.isPending}>
          Cancel
        </Button>
        <Button onClick={handleUpload} disabled={files.length === 0} isLoading={uploadMultiple.isPending}>
          Upload {files.length > 0 ? `${files.length} file(s)` : ''}
        </Button>
      </div>
    </Modal>
  )
}
