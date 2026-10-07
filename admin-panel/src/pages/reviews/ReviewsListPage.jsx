import { useEffect, useMemo, useState } from 'react'
import { Check, X as XIcon, EyeOff, MessageSquareReply, Trash2, RotateCcw, Star } from 'lucide-react'
import { Card, Table, Badge, Select, Button, Pagination, SkeletonTable, EmptyState, Modal, Textarea, DatePicker } from '@/components/ui'
import {
  useReviewsList,
  useTrashedReviews,
  useUpdateReviewStatus,
  useHideReview,
  useReplyToReview,
  useDeleteReview,
  useRestoreReview,
} from '@/hooks/useReviews'
import { useServicesList } from '@/hooks/useServices'
import { useToast } from '@/hooks/useToast'
import { formatDate } from '@/utils/format'

const PER_PAGE = 10

const STATUS_VARIANT = { pending: 'warning', approved: 'success', rejected: 'danger', hidden: 'default' }

const STATUS_FILTER_OPTIONS = [
  { value: '', label: 'All statuses' },
  { value: 'pending', label: 'Pending' },
  { value: 'approved', label: 'Approved' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'hidden', label: 'Hidden' },
]

const RATING_FILTER_OPTIONS = [
  { value: '', label: 'All ratings' },
  ...[5, 4, 3, 2, 1].map((n) => ({ value: String(n), label: `${n} star${n > 1 ? 's' : ''}` })),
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

function ReplyModal({ review, onClose }) {
  const [reply, setReply] = useState('')
  const replyToReview = useReplyToReview()
  const toast = useToast()

  useEffect(() => setReply(review?.admin_reply ?? ''), [review])

  const submit = () => {
    if (!reply.trim()) return
    replyToReview.mutate(
      { uuid: review.uuid, reply: reply.trim() },
      {
        onSuccess: () => {
          toast.success('Reply posted')
          onClose()
        },
        onError: () => toast.error('Failed to post reply', 'Please try again.'),
      },
    )
  }

  return (
    <Modal isOpen={Boolean(review)} onClose={onClose} title="Reply to Review">
      {review && (
        <div className="space-y-4">
          <div className="rounded-lg bg-gray-50 p-3 text-sm text-gray-600">
            <p className="mb-1 font-medium text-gray-800">{review.customer?.name}</p>
            <StarRating rating={review.rating} />
            <p className="mt-2">{review.comment}</p>
          </div>
          <Textarea label="Your Reply" rows={4} value={reply} onChange={(e) => setReply(e.target.value)} placeholder="Thank the customer or address their feedback…" />
        </div>
      )}
      <div className="mt-4 flex justify-end gap-2 border-t border-gray-100 pt-4">
        <Button variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button onClick={submit} isLoading={replyToReview.isPending} disabled={!reply.trim()}>
          Post Reply
        </Button>
      </div>
    </Modal>
  )
}

export function ReviewsListPage() {
  const [view, setView] = useState('active')
  const [page, setPage] = useState(1)
  const [ratingFilter, setRatingFilter] = useState('')
  const [serviceFilter, setServiceFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [replyTarget, setReplyTarget] = useState(null)
  const [confirmDelete, setConfirmDelete] = useState(null)

  const toast = useToast()

  useEffect(() => setPage(1), [ratingFilter, serviceFilter, statusFilter, dateFrom, dateTo, view])

  const { data: servicesPage } = useServicesList({ per_page: 100 })

  const params = useMemo(
    () => ({
      page,
      per_page: PER_PAGE,
      'filter[rating]': ratingFilter || undefined,
      'filter[service]': serviceFilter || undefined,
      'filter[status]': view === 'active' ? statusFilter || undefined : undefined,
      date_from: dateFrom || undefined,
      date_to: dateTo || undefined,
    }),
    [page, ratingFilter, serviceFilter, statusFilter, dateFrom, dateTo, view],
  )

  const activeQuery = useReviewsList(params)
  const trashedQuery = useTrashedReviews(params)
  const query = view === 'active' ? activeQuery : trashedQuery

  const updateStatus = useUpdateReviewStatus()
  const hideReview = useHideReview()
  const deleteReview = useDeleteReview()
  const restoreReview = useRestoreReview()

  const reviews = query.data?.data ?? []
  const meta = query.data?.meta
  const isTrashed = view === 'trashed'
  const services = servicesPage?.data ?? []

  const decide = (uuid, status) => {
    updateStatus.mutate(
      { uuid, status },
      {
        onSuccess: () => toast.success(`Review ${status}`),
        onError: () => toast.error('Update failed', 'Please try again.'),
      },
    )
  }

  const handleHide = (review) => {
    hideReview.mutate(review.uuid, {
      onSuccess: () => toast.success('Review hidden'),
      onError: () => toast.error('Failed to hide review', 'Please try again.'),
    })
  }

  const handleDelete = () => {
    deleteReview.mutate(confirmDelete.uuid, {
      onSuccess: () => {
        toast.success('Review deleted')
        setConfirmDelete(null)
      },
      onError: () => toast.error('Delete failed', 'Please try again.'),
    })
  }

  const handleRestore = (review) => {
    restoreReview.mutate(review.uuid, {
      onSuccess: () => toast.success('Review restored'),
      onError: () => toast.error('Restore failed', 'Please try again.'),
    })
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold text-gray-900">Reviews</h1>
        <p className="mt-1 text-sm text-gray-500">Moderate customer reviews and respond to feedback</p>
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
          <div className="flex flex-wrap items-end gap-3">
            <Select label="Rating" options={RATING_FILTER_OPTIONS} value={ratingFilter} onChange={(e) => setRatingFilter(e.target.value)} className="w-40" />
            <Select
              label="Service"
              options={[{ value: '', label: 'All services' }, ...services.map((s) => ({ value: s.uuid, label: s.name }))]}
              value={serviceFilter}
              onChange={(e) => setServiceFilter(e.target.value)}
              className="w-48"
            />
            {!isTrashed && (
              <Select label="Status" options={STATUS_FILTER_OPTIONS} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="w-40" />
            )}
            <DatePicker label="From" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="w-40" />
            <DatePicker label="To" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="w-40" />
          </div>

          {query.isLoading ? (
            <SkeletonTable rows={PER_PAGE} columns={7} />
          ) : reviews.length === 0 ? (
            <EmptyState title={isTrashed ? 'Trash is empty' : 'No reviews found'} description={isTrashed ? undefined : 'Try adjusting your filters.'} />
          ) : (
            <Table>
              <Table.Head>
                <Table.Row>
                  <Table.HeaderCell>Customer</Table.HeaderCell>
                  <Table.HeaderCell>Service</Table.HeaderCell>
                  <Table.HeaderCell>Rating</Table.HeaderCell>
                  <Table.HeaderCell>Review</Table.HeaderCell>
                  <Table.HeaderCell>Status</Table.HeaderCell>
                  <Table.HeaderCell>Date</Table.HeaderCell>
                  <Table.HeaderCell className="text-right">Actions</Table.HeaderCell>
                </Table.Row>
              </Table.Head>
              <Table.Body>
                {reviews.map((r) => (
                  <Table.Row key={r.uuid}>
                    <Table.Cell>
                      <div className="font-medium text-gray-900">{r.customer?.name ?? 'Unknown'}</div>
                      <div className="text-xs text-gray-400">{r.customer?.phone}</div>
                    </Table.Cell>
                    <Table.Cell>{r.service?.name ?? '—'}</Table.Cell>
                    <Table.Cell>
                      <StarRating rating={r.rating} />
                    </Table.Cell>
                    <Table.Cell>
                      <p className="max-w-xs truncate text-gray-600" title={r.comment}>
                        {r.comment}
                      </p>
                      {r.admin_reply && <p className="mt-0.5 truncate text-xs text-primary" title={r.admin_reply}>↳ {r.admin_reply}</p>}
                    </Table.Cell>
                    <Table.Cell>
                      <Badge variant={STATUS_VARIANT[r.status]}>{r.status}</Badge>
                    </Table.Cell>
                    <Table.Cell>{formatDate(r.created_at)}</Table.Cell>
                    <Table.Cell>
                      <div className="flex justify-end gap-1">
                        {isTrashed ? (
                          <Button size="sm" variant="ghost" leadingIcon={RotateCcw} onClick={() => handleRestore(r)} isLoading={restoreReview.isPending}>
                            Restore
                          </Button>
                        ) : (
                          <>
                            {r.status === 'pending' && (
                              <>
                                <button type="button" onClick={() => decide(r.uuid, 'approved')} className="rounded-md p-2 text-green-600 hover:bg-green-50" aria-label="Approve review">
                                  <Check size={16} />
                                </button>
                                <button type="button" onClick={() => decide(r.uuid, 'rejected')} className="rounded-md p-2 text-red-600 hover:bg-red-50" aria-label="Reject review">
                                  <XIcon size={16} />
                                </button>
                              </>
                            )}
                            {r.status !== 'hidden' && (
                              <button type="button" onClick={() => handleHide(r)} className="rounded-md p-2 text-gray-500 hover:bg-gray-100 hover:text-gray-700" aria-label="Hide review">
                                <EyeOff size={16} />
                              </button>
                            )}
                            <button type="button" onClick={() => setReplyTarget(r)} className="rounded-md p-2 text-gray-500 hover:bg-gray-100 hover:text-gray-700" aria-label="Reply to review">
                              <MessageSquareReply size={16} />
                            </button>
                            <button type="button" onClick={() => setConfirmDelete(r)} className="rounded-md p-2 text-gray-500 hover:bg-red-50 hover:text-red-600" aria-label="Delete review">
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

          {meta && meta.last_page > 1 && <Pagination currentPage={meta.current_page} totalPages={meta.last_page} onPageChange={setPage} />}
        </Card.Body>
      </Card>

      <ReplyModal review={replyTarget} onClose={() => setReplyTarget(null)} />

      <Modal
        isOpen={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        title="Delete review?"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setConfirmDelete(null)}>
              Cancel
            </Button>
            <Button variant="danger" onClick={handleDelete} isLoading={deleteReview.isPending}>
              Delete
            </Button>
          </div>
        }
      >
        {`This review from "${confirmDelete?.customer?.name}" will be moved to trash. You can restore it later.`}
      </Modal>
    </div>
  )
}
