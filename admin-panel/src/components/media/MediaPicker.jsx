import { useEffect, useRef, useState } from 'react'
import { ImagePlus, UploadCloud } from 'lucide-react'
import { Modal } from '@/components/ui/Modal'
import { Button, SearchBar, Select, SkeletonTable, EmptyState } from '@/components/ui'
import { MediaGrid } from '@/components/media/MediaGrid'
import { useMediaList, useUploadMedia } from '@/hooks/useMedia'
import { useMediaFoldersList } from '@/hooks/useMediaFolders'
import { useToast } from '@/hooks/useToast'

const PER_PAGE = 20

/**
 * The reusable picker referenced across this module — "select an existing
 * media item instead of uploading the same image repeatedly." Any form
 * field that needs an image can open this and get back a `{ uuid, url,
 * name }` media object via onSelect, whether the admin picks an existing
 * item or uploads a fresh one (which is immediately usable — no separate
 * confirm step, single-click/single-upload both select-and-close).
 */
export function MediaPicker({ isOpen, onClose, onSelect }) {
  const [tab, setTab] = useState('existing')
  const [search, setSearch] = useState('')
  const [folderUuid, setFolderUuid] = useState('')
  const fileInputRef = useRef(null)
  const toast = useToast()

  const { data: folders } = useMediaFoldersList()
  const params = { page: 1, per_page: PER_PAGE, search: search || undefined, 'filter[folder]': folderUuid || undefined }
  const { data, isLoading } = useMediaList(params)
  const uploadMedia = useUploadMedia()

  useEffect(() => {
    if (!isOpen) return
    setTab('existing')
    setSearch('')
    setFolderUuid('')
  }, [isOpen])

  const items = data?.data ?? []

  const handlePick = (item) => {
    onSelect(item)
    onClose()
  }

  const handleUploadFile = (e) => {
    const file = e.target.files?.[0]
    if (!file) return

    uploadMedia.mutate(
      { file },
      {
        onSuccess: (media) => {
          toast.success('Uploaded', `"${media.name}" was added to the library.`)
          handlePick(media)
        },
        onError: () => toast.error('Upload failed', 'Check the file type (JPG, JPEG, PNG, WEBP) and size (max 5MB).'),
      },
    )
    e.target.value = ''
  }

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Select Media" size="xl">
      <div className="space-y-4">
        <div className="flex w-fit rounded-lg border border-gray-200 bg-white p-1 text-sm">
          <button
            type="button"
            onClick={() => setTab('existing')}
            className={`rounded-md px-3 py-1.5 font-medium transition-colors ${tab === 'existing' ? 'bg-primary text-white' : 'text-gray-600 hover:bg-gray-100'}`}
          >
            Choose Existing
          </button>
          <button
            type="button"
            onClick={() => setTab('upload')}
            className={`rounded-md px-3 py-1.5 font-medium transition-colors ${tab === 'upload' ? 'bg-primary text-white' : 'text-gray-600 hover:bg-gray-100'}`}
          >
            Upload New
          </button>
        </div>

        {tab === 'existing' ? (
          <>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <SearchBar value={search} onChange={setSearch} placeholder="Search media…" className="sm:max-w-xs" />
              <Select
                options={[{ value: '', label: 'All folders' }, ...(folders ?? []).map((f) => ({ value: f.uuid, label: f.name }))]}
                value={folderUuid}
                onChange={(e) => setFolderUuid(e.target.value)}
                className="sm:max-w-[10rem]"
              />
            </div>

            <div className="max-h-[26rem] overflow-y-auto">
              {isLoading ? (
                <SkeletonTable rows={4} columns={5} />
              ) : items.length === 0 ? (
                <EmptyState icon={ImagePlus} title="No media found" description="Try a different search, or upload a new file." />
              ) : (
                <MediaGrid items={items} selectable onSelect={handlePick} />
              )}
            </div>
          </>
        ) : (
          <div>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex w-full flex-col items-center gap-2 rounded-lg border-2 border-dashed border-gray-300 px-4 py-10 text-gray-500 hover:border-primary hover:text-primary"
            >
              <UploadCloud size={28} />
              <span className="text-sm font-medium">{uploadMedia.isPending ? 'Uploading…' : 'Click to choose an image'}</span>
              <span className="text-xs text-gray-400">JPG, JPEG, PNG, or WEBP — up to 5MB</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleUploadFile}
              className="hidden"
              disabled={uploadMedia.isPending}
            />
          </div>
        )}

        <div className="flex justify-end border-t border-gray-100 pt-4">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
        </div>
      </div>
    </Modal>
  )
}
