import { useEffect, useMemo, useState } from 'react'
import { Plus, Upload, Eye, Pencil, Trash2, RotateCcw, Star, ImageOff, GripVertical } from 'lucide-react'
import {
  Button,
  Card,
  Badge,
  Select,
  SearchBar,
  Pagination,
  Skeleton,
  EmptyState,
  Modal,
} from '@/components/ui'
import { GalleryFormDrawer } from '@/components/gallery/GalleryFormDrawer'
import { GalleryBulkUploadModal } from '@/components/gallery/GalleryBulkUploadModal'
import {
  useGalleryList,
  useTrashedGallery,
  useGalleryCategories,
  useDeleteGalleryItem,
  useRestoreGalleryItem,
  useReorderGallery,
} from '@/hooks/useGallery'
import { useToast } from '@/hooks/useToast'
import { formatDate } from '@/utils/format'

const PER_PAGE = 12

const STATUS_VARIANT = { draft: 'default', published: 'success', archived: 'warning' }

const STATUS_FILTER_OPTIONS = [
  { value: '', label: 'All statuses' },
  { value: 'draft', label: 'Draft' },
  { value: 'published', label: 'Published' },
  { value: 'archived', label: 'Archived' },
]

export function GalleryListPage() {
  const [view, setView] = useState('active')
  const [page, setPage] = useState(1)
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('')
  const [formTarget, setFormTarget] = useState(null) // { item: null|GalleryItem } while open
  const [bulkUploadOpen, setBulkUploadOpen] = useState(false)
  const [previewItem, setPreviewItem] = useState(null)
  const [confirmDelete, setConfirmDelete] = useState(null)
  const [dragIndex, setDragIndex] = useState(null)

  const toast = useToast()

  useEffect(() => {
    const id = setTimeout(() => setSearch(searchInput), 400)
    return () => clearTimeout(id)
  }, [searchInput])

  useEffect(() => setPage(1), [search, statusFilter, categoryFilter, view])

  const params = useMemo(
    () => ({
      page,
      per_page: PER_PAGE,
      search: search || undefined,
      'filter[status]': view === 'active' ? statusFilter || undefined : undefined,
      'filter[category]': categoryFilter || undefined,
    }),
    [page, search, statusFilter, categoryFilter, view],
  )

  const activeQuery = useGalleryList(params)
  const trashedQuery = useTrashedGallery(params)
  const query = view === 'active' ? activeQuery : trashedQuery

  const { data: categories } = useGalleryCategories()
  const deleteItem = useDeleteGalleryItem()
  const restoreItem = useRestoreGalleryItem()
  const reorderItems = useReorderGallery()

  const items = query.data?.data ?? []
  const meta = query.data?.meta
  const isTrashed = view === 'trashed'
  const canReorder = !isTrashed && !search && !statusFilter && !categoryFilter

  const handleDelete = () => {
    deleteItem.mutate(confirmDelete.uuid, {
      onSuccess: () => {
        toast.success('Photo deleted', `"${confirmDelete.title}" moved to trash.`)
        setConfirmDelete(null)
      },
      onError: () => toast.error('Delete failed', 'Please try again.'),
    })
  }

  const handleRestore = (item) => {
    restoreItem.mutate(item.uuid, {
      onSuccess: () => toast.success('Photo restored', `"${item.title}" is active again.`),
      onError: () => toast.error('Restore failed', 'Please try again.'),
    })
  }

  const handleDragStart = (index) => (e) => {
    setDragIndex(index)
    e.dataTransfer.effectAllowed = 'move'
  }

  const handleDragOver = (e) => {
    e.preventDefault()
    e.dataTransfer.dropEffect = 'move'
  }

  const handleDrop = (index) => (e) => {
    e.preventDefault()
    if (dragIndex === null || dragIndex === index) {
      setDragIndex(null)
      return
    }
    const reordered = [...items]
    const [moved] = reordered.splice(dragIndex, 1)
    reordered.splice(index, 0, moved)
    setDragIndex(null)
    reorderItems.mutate(
      reordered.map((i) => i.uuid),
      { onError: () => toast.error('Reorder failed', 'Please try again.') },
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">Gallery</h1>
          <p className="mt-1 text-sm text-gray-500">Manage photos shown across the salon's gallery</p>
        </div>
        {!isTrashed && (
          <div className="flex gap-2">
            <Button variant="outline" leadingIcon={Upload} onClick={() => setBulkUploadOpen(true)}>
              Bulk Upload
            </Button>
            <Button leadingIcon={Plus} onClick={() => setFormTarget({ item: null })}>
              Add Photo
            </Button>
          </div>
        )}
      </div>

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

      <Card>
        <Card.Body className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <SearchBar value={searchInput} onChange={setSearchInput} placeholder="Search photos…" className="sm:max-w-xs" />
            {!isTrashed && (
              <Select
                options={STATUS_FILTER_OPTIONS}
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="sm:max-w-[10rem]"
              />
            )}
            <Select
              options={[{ value: '', label: 'All categories' }, ...(categories ?? []).map((c) => ({ value: c, label: c }))]}
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="sm:max-w-[10rem]"
            />
          </div>

          {query.isLoading ? (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
              {Array.from({ length: PER_PAGE }).map((_, i) => (
                <Skeleton key={i} className="aspect-square rounded-lg" />
              ))}
            </div>
          ) : items.length === 0 ? (
            <EmptyState
              title={isTrashed ? 'Trash is empty' : 'No photos found'}
              description={isTrashed ? undefined : 'Try adjusting your search or filters, or add a new photo.'}
            />
          ) : (
            <>
              {canReorder && (
                <p className="text-xs text-gray-400">Drag photos to change their display order.</p>
              )}
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
                {items.map((item, index) => (
                  <div
                    key={item.uuid}
                    draggable={canReorder}
                    onDragStart={canReorder ? handleDragStart(index) : undefined}
                    onDragOver={canReorder ? handleDragOver : undefined}
                    onDrop={canReorder ? handleDrop(index) : undefined}
                    onDragEnd={() => setDragIndex(null)}
                    className={`group relative overflow-hidden rounded-lg bg-gray-100 transition-opacity ${dragIndex === index ? 'opacity-40' : ''} ${canReorder ? 'cursor-grab active:cursor-grabbing' : ''}`}
                  >
                  <div className="aspect-square">
                    {item.image_url ? (
                      <img src={item.image_url} alt={item.title} className="h-full w-full object-cover" />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center">
                        <ImageOff size={24} className="text-gray-300" />
                      </div>
                    )}
                  </div>
                  {canReorder && (
                    <span className="absolute left-1.5 bottom-1.5 rounded-full bg-white/90 p-1 opacity-0 shadow-sm transition-opacity group-hover:opacity-100">
                      <GripVertical size={12} className="text-gray-500" />
                    </span>
                  )}

                  {item.is_featured && (
                    <span className="absolute left-1.5 top-1.5 rounded-full bg-white/90 p-1 shadow-sm">
                      <Star size={12} className="fill-primary text-primary" aria-label="Featured" />
                    </span>
                  )}
                  <span className="absolute right-1.5 top-1.5">
                    <Badge variant={STATUS_VARIANT[item.status]} className="shadow-sm">
                      {item.status}
                    </Badge>
                  </span>

                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent px-2 pb-1.5 pt-4">
                    <p className="truncate text-xs font-medium text-white">{item.title}</p>
                    <p className="truncate text-[10px] text-white/70">{item.category}</p>
                  </div>

                  <div className="absolute inset-0 flex items-center justify-center gap-1.5 bg-black/40 opacity-0 transition-opacity group-hover:opacity-100">
                    <button
                      type="button"
                      onClick={() => setPreviewItem(item)}
                      className="rounded-md bg-white/90 p-2 text-gray-700 hover:bg-white"
                      aria-label={`Preview ${item.title}`}
                    >
                      <Eye size={15} />
                    </button>
                    {isTrashed ? (
                      <button
                        type="button"
                        onClick={() => handleRestore(item)}
                        className="rounded-md bg-white/90 p-2 text-gray-700 hover:bg-white"
                        aria-label={`Restore ${item.title}`}
                      >
                        <RotateCcw size={15} />
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => setFormTarget({ item })}
                          className="rounded-md bg-white/90 p-2 text-gray-700 hover:bg-white"
                          aria-label={`Edit ${item.title}`}
                        >
                          <Pencil size={15} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(item)}
                          className="rounded-md bg-white/90 p-2 text-red-600 hover:bg-white"
                          aria-label={`Delete ${item.title}`}
                        >
                          <Trash2 size={15} />
                        </button>
                      </>
                    )}
                  </div>
                </div>
                ))}
              </div>
            </>
          )}

          {meta && meta.last_page > 1 && (
            <Pagination currentPage={meta.current_page} totalPages={meta.last_page} onPageChange={setPage} />
          )}
        </Card.Body>
      </Card>

      <GalleryFormDrawer isOpen={Boolean(formTarget)} onClose={() => setFormTarget(null)} item={formTarget?.item} />
      <GalleryBulkUploadModal isOpen={bulkUploadOpen} onClose={() => setBulkUploadOpen(false)} />

      <Modal isOpen={Boolean(previewItem)} onClose={() => setPreviewItem(null)} title={previewItem?.title} size="lg">
        {previewItem && (
          <div className="space-y-3">
            <img src={previewItem.image_url} alt={previewItem.title} className="max-h-[60vh] w-full rounded-lg object-contain" />
            <div className="flex flex-wrap items-center gap-2 text-sm text-gray-600">
              <Badge variant={STATUS_VARIANT[previewItem.status]}>{previewItem.status}</Badge>
              <span>{previewItem.category}</span>
              {previewItem.is_featured && (
                <span className="flex items-center gap-1 text-primary">
                  <Star size={13} className="fill-primary" /> Featured
                </span>
              )}
              <span className="ml-auto text-xs text-gray-400">Added {formatDate(previewItem.created_at)}</span>
            </div>
            {previewItem.caption && <p className="text-sm italic text-gray-500">{previewItem.caption}</p>}
            {previewItem.description && <p className="text-sm text-gray-600">{previewItem.description}</p>}
          </div>
        )}
      </Modal>

      <Modal
        isOpen={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        title="Delete photo?"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setConfirmDelete(null)}>
              Cancel
            </Button>
            <Button variant="danger" onClick={handleDelete} isLoading={deleteItem.isPending}>
              Delete
            </Button>
          </div>
        }
      >
        {`"${confirmDelete?.title}" will be moved to trash. You can restore it later from the Trashed view.`}
      </Modal>
    </div>
  )
}
