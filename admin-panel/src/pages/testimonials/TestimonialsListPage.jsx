import { useEffect, useMemo, useState } from 'react'
import { Plus, Pencil, Trash2, RotateCcw, Check, X as XIcon, Star, UserRound, Eye, EyeOff, ArrowUp, ArrowDown } from 'lucide-react'
import { Button, Card, Table, Badge, Select, SearchBar, Pagination, SkeletonTable, EmptyState, Modal } from '@/components/ui'
import { TestimonialFormDrawer } from '@/components/testimonials/TestimonialFormDrawer'
import {
  useTestimonialsList,
  useTrashedTestimonials,
  useDeleteTestimonial,
  useRestoreTestimonial,
  useUpdateTestimonialStatus,
  usePublishTestimonial,
  useUnpublishTestimonial,
  useReorderTestimonials,
} from '@/hooks/useTestimonials'
import { useToast } from '@/hooks/useToast'
import { formatDate } from '@/utils/format'

const PER_PAGE = 10

const STATUS_VARIANT = { pending: 'warning', approved: 'success', rejected: 'danger' }

const STATUS_FILTER_OPTIONS = [
  { value: '', label: 'All statuses' },
  { value: 'pending', label: 'Pending' },
  { value: 'approved', label: 'Approved' },
  { value: 'rejected', label: 'Rejected' },
]

function StarRating({ rating }) {
  return (
    <div className="flex items-center gap-0.5">
      {Array.from({ length: 5 }).map((_, i) => (
        <Star key={i} size={13} className={i < rating ? 'fill-primary text-primary' : 'text-gray-200'} />
      ))}
    </div>
  )
}

export function TestimonialsListPage() {
  const [view, setView] = useState('active')
  const [page, setPage] = useState(1)
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [formTarget, setFormTarget] = useState(null) // { testimonial: null|Testimonial } while open
  const [confirmDelete, setConfirmDelete] = useState(null)

  const toast = useToast()

  useEffect(() => {
    const id = setTimeout(() => setSearch(searchInput), 400)
    return () => clearTimeout(id)
  }, [searchInput])

  useEffect(() => setPage(1), [search, statusFilter, view])

  const params = useMemo(
    () => ({
      page,
      per_page: PER_PAGE,
      search: search || undefined,
      'filter[status]': view === 'active' ? statusFilter || undefined : undefined,
    }),
    [page, search, statusFilter, view],
  )

  const activeQuery = useTestimonialsList(params)
  const trashedQuery = useTrashedTestimonials(params)
  const query = view === 'active' ? activeQuery : trashedQuery

  const deleteTestimonial = useDeleteTestimonial()
  const restoreTestimonial = useRestoreTestimonial()
  const updateStatus = useUpdateTestimonialStatus()
  const publishTestimonial = usePublishTestimonial()
  const unpublishTestimonial = useUnpublishTestimonial()
  const reorderTestimonials = useReorderTestimonials()

  const testimonials = query.data?.data ?? []
  const meta = query.data?.meta
  const isTrashed = view === 'trashed'
  // Same reasoning as PricingPlansListPage — reordering only makes sense
  // against the plain, unfiltered, in-order view.
  const canReorder = !isTrashed && !search && !statusFilter

  const decide = (uuid, status) => {
    updateStatus.mutate(
      { uuid, status },
      {
        onSuccess: () => toast.success(`Testimonial ${status}`),
        onError: () => toast.error('Update failed', 'Please try again.'),
      },
    )
  }

  const handleDelete = () => {
    deleteTestimonial.mutate(confirmDelete.uuid, {
      onSuccess: () => {
        toast.success('Testimonial deleted')
        setConfirmDelete(null)
      },
      onError: () => toast.error('Delete failed', 'Please try again.'),
    })
  }

  const handleRestore = (t) => {
    restoreTestimonial.mutate(t.uuid, {
      onSuccess: () => toast.success('Testimonial restored'),
      onError: () => toast.error('Restore failed', 'Please try again.'),
    })
  }

  const togglePublish = (t) => {
    const mutation = t.is_published ? unpublishTestimonial : publishTestimonial
    mutation.mutate(t.uuid, {
      onSuccess: () => toast.success(t.is_published ? 'Testimonial unpublished' : 'Testimonial published'),
      onError: (error) => toast.error('Update failed', error?.response?.data?.message ?? 'Please try again.'),
    })
  }

  const move = (index, direction) => {
    const target = index + direction
    if (target < 0 || target >= testimonials.length) return
    const reordered = [...testimonials]
    ;[reordered[index], reordered[target]] = [reordered[target], reordered[index]]
    reorderTestimonials.mutate(
      reordered.map((t) => t.uuid),
      { onError: () => toast.error('Reorder failed', 'Please try again.') },
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">Testimonials</h1>
          <p className="mt-1 text-sm text-gray-500">Curate client quotes shown on the salon's website</p>
        </div>
        {!isTrashed && (
          <Button leadingIcon={Plus} onClick={() => setFormTarget({ testimonial: null })}>
            New Testimonial
          </Button>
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
            <SearchBar
              value={searchInput}
              onChange={setSearchInput}
              placeholder="Search by customer or content…"
              className="sm:max-w-xs"
            />
            {!isTrashed && (
              <Select
                options={STATUS_FILTER_OPTIONS}
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="sm:max-w-[10rem]"
              />
            )}
          </div>

          {query.isLoading ? (
            <SkeletonTable rows={PER_PAGE} columns={6} />
          ) : testimonials.length === 0 ? (
            <EmptyState
              title={isTrashed ? 'Trash is empty' : 'No testimonials found'}
              description={isTrashed ? undefined : 'Try adjusting your search or filters, or add a new testimonial.'}
            />
          ) : (
            <Table>
              <Table.Head>
                <Table.Row>
                  <Table.HeaderCell>Customer</Table.HeaderCell>
                  <Table.HeaderCell>Testimonial</Table.HeaderCell>
                  <Table.HeaderCell>Rating</Table.HeaderCell>
                  <Table.HeaderCell>Status</Table.HeaderCell>
                  <Table.HeaderCell>Date</Table.HeaderCell>
                  <Table.HeaderCell className="text-right">Actions</Table.HeaderCell>
                </Table.Row>
              </Table.Head>
              <Table.Body>
                {testimonials.map((t, index) => (
                  <Table.Row key={t.uuid}>
                    <Table.Cell>
                      <div className="flex items-center gap-3">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-gray-100">
                          {t.image_url ? (
                            <img src={t.image_url} alt="" className="h-full w-full object-cover" />
                          ) : (
                            <UserRound size={16} className="text-gray-300" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 font-medium text-gray-900">
                            {t.customer?.name ?? 'Unknown'}
                            {t.is_featured && <Star size={12} className="fill-primary text-primary" aria-label="Featured" />}
                          </div>
                          <div className="truncate text-xs text-gray-400">{t.position || t.customer?.phone}</div>
                        </div>
                      </div>
                    </Table.Cell>
                    <Table.Cell>
                      <p className="max-w-xs truncate text-gray-600" title={t.content}>
                        {t.content}
                      </p>
                    </Table.Cell>
                    <Table.Cell>
                      <StarRating rating={t.rating} />
                    </Table.Cell>
                    <Table.Cell>
                      <Badge variant={STATUS_VARIANT[t.status]}>{t.status}</Badge>
                      {t.is_published && (
                        <Badge variant="info" className="ml-1">
                          published
                        </Badge>
                      )}
                    </Table.Cell>
                    <Table.Cell>{formatDate(t.created_at)}</Table.Cell>
                    <Table.Cell>
                      <div className="flex justify-end gap-1">
                        {isTrashed ? (
                          <Button size="sm" variant="ghost" leadingIcon={RotateCcw} onClick={() => handleRestore(t)} isLoading={restoreTestimonial.isPending}>
                            Restore
                          </Button>
                        ) : (
                          <>
                            {canReorder && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => move(index, -1)}
                                  disabled={index === 0}
                                  className="rounded-md p-2 text-gray-400 hover:bg-gray-100 hover:text-gray-700 disabled:opacity-30"
                                  aria-label="Move up"
                                >
                                  <ArrowUp size={15} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => move(index, 1)}
                                  disabled={index === testimonials.length - 1}
                                  className="rounded-md p-2 text-gray-400 hover:bg-gray-100 hover:text-gray-700 disabled:opacity-30"
                                  aria-label="Move down"
                                >
                                  <ArrowDown size={15} />
                                </button>
                              </>
                            )}
                            {t.status === 'pending' && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => decide(t.uuid, 'approved')}
                                  className="rounded-md p-2 text-green-600 hover:bg-green-50"
                                  aria-label="Approve testimonial"
                                >
                                  <Check size={16} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => decide(t.uuid, 'rejected')}
                                  className="rounded-md p-2 text-red-600 hover:bg-red-50"
                                  aria-label="Reject testimonial"
                                >
                                  <XIcon size={16} />
                                </button>
                              </>
                            )}
                            {t.status === 'approved' && (
                              <button
                                type="button"
                                onClick={() => togglePublish(t)}
                                className="rounded-md p-2 text-gray-500 hover:bg-gray-100 hover:text-gray-700"
                                aria-label={t.is_published ? 'Unpublish testimonial' : 'Publish testimonial'}
                              >
                                {t.is_published ? <EyeOff size={16} /> : <Eye size={16} />}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setFormTarget({ testimonial: t })}
                              className="rounded-md p-2 text-gray-500 hover:bg-gray-100 hover:text-gray-700"
                              aria-label={`Edit testimonial from ${t.customer?.name}`}
                            >
                              <Pencil size={16} />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDelete(t)}
                              className="rounded-md p-2 text-gray-500 hover:bg-red-50 hover:text-red-600"
                              aria-label={`Delete testimonial from ${t.customer?.name}`}
                            >
                              <Trash2 size={16} />
                            </button>
                          </>
                        )}
                      </div>
                    </Table.Cell>
                  </Table.Row>
                ))}
              </Table.Body>
            </Table>
          )}

          {meta && meta.last_page > 1 && (
            <Pagination currentPage={meta.current_page} totalPages={meta.last_page} onPageChange={setPage} />
          )}
        </Card.Body>
      </Card>

      <TestimonialFormDrawer
        isOpen={Boolean(formTarget)}
        onClose={() => setFormTarget(null)}
        testimonial={formTarget?.testimonial}
      />

      <Modal
        isOpen={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        title="Delete testimonial?"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setConfirmDelete(null)}>
              Cancel
            </Button>
            <Button variant="danger" onClick={handleDelete} isLoading={deleteTestimonial.isPending}>
              Delete
            </Button>
          </div>
        }
      >
        {`This testimonial from "${confirmDelete?.customer?.name}" will be moved to trash. You can restore it later.`}
      </Modal>
    </div>
  )
}
