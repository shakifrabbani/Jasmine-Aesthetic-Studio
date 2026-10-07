import { useEffect, useMemo, useState } from 'react'
import { Upload, Folder, FolderPlus, Pencil, Trash2, ImagePlus, Copy } from 'lucide-react'
import { Button, Card, Select, SearchBar, Pagination, SkeletonTable, EmptyState, Modal, Input } from '@/components/ui'
import { MediaGrid } from '@/components/media/MediaGrid'
import { MediaUploadModal } from '@/components/media/MediaUploadModal'
import { useMediaList, useTrashedMedia, useUpdateMedia, useDeleteMedia, useRestoreMedia } from '@/hooks/useMedia'
import {
  useMediaFoldersList,
  useCreateMediaFolder,
  useUpdateMediaFolder,
  useDeleteMediaFolder,
} from '@/hooks/useMediaFolders'
import { useToast } from '@/hooks/useToast'
import { formatDate } from '@/utils/format'

const PER_PAGE = 20

function RenameFolderModal({ folder, onClose }) {
  const [name, setName] = useState('')
  const createFolder = useCreateMediaFolder()
  const updateFolder = useUpdateMediaFolder()
  const toast = useToast()
  const isEditing = Boolean(folder && folder !== 'new')

  useEffect(() => setName(isEditing ? folder.name : ''), [folder, isEditing])

  const isPending = createFolder.isPending || updateFolder.isPending

  const submit = () => {
    if (!name.trim()) return
    const onSuccess = () => {
      toast.success(isEditing ? 'Folder renamed' : 'Folder created')
      onClose()
    }
    const onError = () => toast.error('Failed', 'Please try again.')

    if (isEditing) {
      updateFolder.mutate({ uuid: folder.uuid, values: { name: name.trim() } }, { onSuccess, onError })
    } else {
      createFolder.mutate({ name: name.trim() }, { onSuccess, onError })
    }
  }

  return (
    <Modal isOpen={Boolean(folder)} onClose={onClose} title={isEditing ? 'Rename Folder' : 'New Folder'}>
      <Input label="Folder Name" value={name} onChange={(e) => setName(e.target.value)} autoFocus />
      <div className="mt-4 flex justify-end gap-2 border-t border-gray-100 pt-4">
        <Button variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button onClick={submit} isLoading={isPending} disabled={!name.trim()}>
          {isEditing ? 'Save' : 'Create'}
        </Button>
      </div>
    </Modal>
  )
}

function RenameMediaModal({ media, onClose }) {
  const [name, setName] = useState('')
  const [folderUuid, setFolderUuid] = useState('')
  const { data: folders } = useMediaFoldersList()
  const updateMedia = useUpdateMedia()
  const toast = useToast()

  useEffect(() => {
    setName(media?.name ?? '')
    setFolderUuid(media?.folder?.uuid ?? '')
  }, [media])

  const submit = () => {
    if (!name.trim()) return
    updateMedia.mutate(
      { uuid: media.uuid, values: { name: name.trim(), folderUuid: folderUuid || null } },
      {
        onSuccess: () => {
          toast.success('Media updated')
          onClose()
        },
        onError: () => toast.error('Update failed', 'Please try again.'),
      },
    )
  }

  return (
    <Modal isOpen={Boolean(media)} onClose={onClose} title="Rename Media">
      {media && (
        <div className="space-y-4">
          <div className="aspect-video overflow-hidden rounded-lg bg-gray-100">
            <img src={media.url} alt={media.name} className="h-full w-full object-contain" />
          </div>
          <Input label="Name" value={name} onChange={(e) => setName(e.target.value)} />
          <Select
            label="Folder"
            options={[{ value: '', label: 'Unfiled' }, ...(folders ?? []).map((f) => ({ value: f.uuid, label: f.name }))]}
            value={folderUuid}
            onChange={(e) => setFolderUuid(e.target.value)}
          />
        </div>
      )}
      <div className="mt-4 flex justify-end gap-2 border-t border-gray-100 pt-4">
        <Button variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button onClick={submit} isLoading={updateMedia.isPending} disabled={!name.trim()}>
          Save
        </Button>
      </div>
    </Modal>
  )
}

function PreviewModal({ media, onClose, onCopyUrl }) {
  return (
    <Modal isOpen={Boolean(media)} onClose={onClose} title={media?.name} size="lg">
      {media && (
        <div className="space-y-3">
          <img src={media.url} alt={media.name} className="max-h-[55vh] w-full rounded-lg object-contain" />
          <div className="grid grid-cols-2 gap-2 text-sm text-gray-600 sm:grid-cols-4">
            <div>
              <p className="text-xs text-gray-400">Dimensions</p>
              <p>{media.width && media.height ? `${media.width}×${media.height}` : '—'}</p>
            </div>
            <div>
              <p className="text-xs text-gray-400">Size</p>
              <p>{media.size_human}</p>
            </div>
            <div>
              <p className="text-xs text-gray-400">Type</p>
              <p className="uppercase">{media.extension}</p>
            </div>
            <div>
              <p className="text-xs text-gray-400">Uploaded</p>
              <p>{formatDate(media.created_at)}</p>
            </div>
          </div>
          <Button variant="outline" leadingIcon={Copy} onClick={() => onCopyUrl(media)} className="w-full">
            Copy URL
          </Button>
        </div>
      )}
    </Modal>
  )
}

export function MediaLibraryPage() {
  const [view, setView] = useState('active')
  const [page, setPage] = useState(1)
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [folderUuid, setFolderUuid] = useState('')
  const [uploadOpen, setUploadOpen] = useState(false)
  const [folderModal, setFolderModal] = useState(null) // null | 'new' | folder object
  const [renameTarget, setRenameTarget] = useState(null)
  const [previewTarget, setPreviewTarget] = useState(null)
  const [confirmDelete, setConfirmDelete] = useState(null)
  const [confirmDeleteFolder, setConfirmDeleteFolder] = useState(null)

  const toast = useToast()

  useEffect(() => {
    const id = setTimeout(() => setSearch(searchInput), 400)
    return () => clearTimeout(id)
  }, [searchInput])

  useEffect(() => setPage(1), [search, folderUuid, view])

  const { data: folders } = useMediaFoldersList()
  const deleteFolder = useDeleteMediaFolder()

  const params = useMemo(
    () => ({ page, per_page: PER_PAGE, search: search || undefined, 'filter[folder]': folderUuid || undefined }),
    [page, search, folderUuid],
  )

  const activeQuery = useMediaList(params)
  const trashedQuery = useTrashedMedia(params)
  const query = view === 'active' ? activeQuery : trashedQuery

  const deleteMedia = useDeleteMedia()
  const restoreMedia = useRestoreMedia()

  const items = query.data?.data ?? []
  const meta = query.data?.meta
  const isTrashed = view === 'trashed'

  const handleDelete = () => {
    deleteMedia.mutate(confirmDelete.uuid, {
      onSuccess: () => {
        toast.success('Media deleted', `"${confirmDelete.name}" moved to trash.`)
        setConfirmDelete(null)
      },
      onError: () => toast.error('Delete failed', 'Please try again.'),
    })
  }

  const handleRestore = (item) => {
    restoreMedia.mutate(item.uuid, {
      onSuccess: () => toast.success('Media restored', `"${item.name}" is active again.`),
      onError: () => toast.error('Restore failed', 'Please try again.'),
    })
  }

  const handleCopyUrl = (item) => {
    navigator.clipboard?.writeText(item.url)
    toast.success('URL copied')
  }

  const handleDeleteFolder = () => {
    deleteFolder.mutate(confirmDeleteFolder.uuid, {
      onSuccess: () => {
        toast.success('Folder deleted')
        if (folderUuid === confirmDeleteFolder.uuid) setFolderUuid('')
        setConfirmDeleteFolder(null)
      },
      onError: () => toast.error('Delete failed', 'Please try again.'),
    })
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">Media Library</h1>
          <p className="mt-1 text-sm text-gray-500">Centralized image storage, reusable across every module</p>
        </div>
        {!isTrashed && (
          <Button leadingIcon={Upload} onClick={() => setUploadOpen(true)}>
            Upload Media
          </Button>
        )}
      </div>

      <div className="flex flex-col gap-4 lg:flex-row">
        <Card className="shrink-0 lg:w-56">
          <Card.Body className="space-y-1">
            <div className="mb-2 flex items-center justify-between">
              <p className="text-xs font-semibold uppercase text-gray-400">Folders</p>
              <button type="button" onClick={() => setFolderModal('new')} className="text-gray-400 hover:text-primary" aria-label="New folder">
                <FolderPlus size={16} />
              </button>
            </div>
            <button
              type="button"
              onClick={() => setFolderUuid('')}
              className={`flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm ${!folderUuid ? 'bg-primary-tint text-primary-hover' : 'text-gray-600 hover:bg-gray-100'}`}
            >
              <Folder size={15} /> All Media
            </button>
            {(folders ?? []).map((folder) => (
              <div
                key={folder.uuid}
                className={`group flex items-center justify-between rounded-md px-2 py-1.5 text-sm ${folderUuid === folder.uuid ? 'bg-primary-tint text-primary-hover' : 'text-gray-600 hover:bg-gray-100'}`}
              >
                <button type="button" onClick={() => setFolderUuid(folder.uuid)} className="flex flex-1 items-center gap-2 text-left">
                  <Folder size={15} />
                  <span className="truncate">{folder.name}</span>
                  <span className="text-xs text-gray-400">({folder.media_count})</span>
                </button>
                <div className="hidden gap-1 group-hover:flex">
                  <button type="button" onClick={() => setFolderModal(folder)} aria-label={`Rename ${folder.name}`}>
                    <Pencil size={13} />
                  </button>
                  <button type="button" onClick={() => setConfirmDeleteFolder(folder)} aria-label={`Delete ${folder.name}`}>
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            ))}
          </Card.Body>
        </Card>

        <Card className="flex-1">
          <Card.Body className="space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <SearchBar value={searchInput} onChange={setSearchInput} placeholder="Search media…" className="sm:max-w-xs" />
              <div className="flex w-fit rounded-lg border border-gray-200 bg-white p-1 text-sm">
                <button
                  type="button"
                  onClick={() => setView('active')}
                  className={`rounded-md px-3 py-1.5 font-medium transition-colors ${view === 'active' ? 'bg-primary text-white' : 'text-gray-600 hover:bg-gray-100'}`}
                >
                  Active
                </button>
                <button
                  type="button"
                  onClick={() => setView('trashed')}
                  className={`rounded-md px-3 py-1.5 font-medium transition-colors ${view === 'trashed' ? 'bg-primary text-white' : 'text-gray-600 hover:bg-gray-100'}`}
                >
                  Trashed
                </button>
              </div>
            </div>

            {query.isLoading ? (
              <SkeletonTable rows={4} columns={5} />
            ) : items.length === 0 ? (
              <EmptyState
                icon={ImagePlus}
                title={isTrashed ? 'Trash is empty' : 'No media found'}
                description={isTrashed ? undefined : 'Upload an image to get started.'}
              />
            ) : (
              <MediaGrid
                items={items}
                isTrashed={isTrashed}
                onPreview={setPreviewTarget}
                onRename={setRenameTarget}
                onDelete={setConfirmDelete}
                onRestore={handleRestore}
                onCopyUrl={handleCopyUrl}
              />
            )}

            {meta && meta.last_page > 1 && (
              <Pagination currentPage={meta.current_page} totalPages={meta.last_page} onPageChange={setPage} />
            )}
          </Card.Body>
        </Card>
      </div>

      <MediaUploadModal isOpen={uploadOpen} onClose={() => setUploadOpen(false)} defaultFolderUuid={folderUuid} />
      <RenameFolderModal folder={folderModal} onClose={() => setFolderModal(null)} />
      <RenameMediaModal media={renameTarget} onClose={() => setRenameTarget(null)} />
      <PreviewModal media={previewTarget} onClose={() => setPreviewTarget(null)} onCopyUrl={handleCopyUrl} />

      <Modal
        isOpen={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        title="Delete media?"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setConfirmDelete(null)}>
              Cancel
            </Button>
            <Button variant="danger" onClick={handleDelete} isLoading={deleteMedia.isPending}>
              Delete
            </Button>
          </div>
        }
      >
        {`"${confirmDelete?.name}" will be moved to trash. You can restore it later.`}
      </Modal>

      <Modal
        isOpen={Boolean(confirmDeleteFolder)}
        onClose={() => setConfirmDeleteFolder(null)}
        title="Delete folder?"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setConfirmDeleteFolder(null)}>
              Cancel
            </Button>
            <Button variant="danger" onClick={handleDeleteFolder} isLoading={deleteFolder.isPending}>
              Delete
            </Button>
          </div>
        }
      >
        {`"${confirmDeleteFolder?.name}" will be deleted. Media inside it will become unfiled, not deleted.`}
      </Modal>
    </div>
  )
}
