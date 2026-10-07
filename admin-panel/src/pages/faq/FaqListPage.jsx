import { useEffect, useMemo, useState } from 'react'
import { Plus, Pencil, Trash2, RotateCcw, Star, ArrowUp, ArrowDown } from 'lucide-react'
import { Button, Card, Table, Badge, Select, SearchBar, Pagination, SkeletonTable, EmptyState, Modal } from '@/components/ui'
import { FaqFormDrawer } from '@/components/faq/FaqFormDrawer'
import { useFaqsList, useTrashedFaqs, useDeleteFaq, useRestoreFaq, useReorderFaqs } from '@/hooks/useFaqs'
import { useToast } from '@/hooks/useToast'

const PER_PAGE = 10
const STATUS_VARIANT = { draft: 'default', published: 'success', archived: 'warning' }

const STATUS_FILTER_OPTIONS = [
  { value: '', label: 'All statuses' },
  { value: 'draft', label: 'Draft' },
  { value: 'published', label: 'Published' },
  { value: 'archived', label: 'Archived' },
]

export function FaqListPage() {
  const [view, setView] = useState('active')
  const [page, setPage] = useState(1)
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [featuredOnly, setFeaturedOnly] = useState(false)
  const [formTarget, setFormTarget] = useState(null)
  const [confirmDelete, setConfirmDelete] = useState(null)

  const toast = useToast()

  useEffect(() => {
    const id = setTimeout(() => setSearch(searchInput), 400)
    return () => clearTimeout(id)
  }, [searchInput])

  useEffect(() => setPage(1), [search, statusFilter, featuredOnly, view])

  const params = useMemo(
    () => ({
      page,
      per_page: PER_PAGE,
      search: search || undefined,
      'filter[status]': view === 'active' ? statusFilter || undefined : undefined,
      'filter[is_featured]': featuredOnly ? 1 : undefined,
    }),
    [page, search, statusFilter, featuredOnly, view],
  )

  const activeQuery = useFaqsList(params)
  const trashedQuery = useTrashedFaqs(params)
  const query = view === 'active' ? activeQuery : trashedQuery
  const isTrashed = view === 'trashed'
  const canReorder = !isTrashed && !search && !statusFilter && !featuredOnly

  const deleteFaq = useDeleteFaq()
  const restoreFaq = useRestoreFaq()
  const reorderFaqs = useReorderFaqs()

  const faqs = query.data?.data ?? []
  const meta = query.data?.meta

  const runDelete = () => {
    deleteFaq.mutate(confirmDelete.uuid, {
      onSuccess: () => {
        toast.success('FAQ deleted', 'Moved to trash.')
        setConfirmDelete(null)
      },
      onError: () => toast.error('Delete failed', 'Please try again.'),
    })
  }

  const handleRestore = (faq) => {
    restoreFaq.mutate(faq.uuid, {
      onSuccess: () => toast.success('FAQ restored', 'It is active again.'),
      onError: () => toast.error('Restore failed', 'Please try again.'),
    })
  }

  const move = (index, direction) => {
    const target = index + direction
    if (target < 0 || target >= faqs.length) return
    const reordered = [...faqs]
    ;[reordered[index], reordered[target]] = [reordered[target], reordered[index]]
    reorderFaqs.mutate(
      reordered.map((f) => f.uuid),
      { onError: () => toast.error('Reorder failed', 'Please try again.') },
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">FAQs</h1>
          <p className="mt-1 text-sm text-gray-500">Manage frequently asked questions</p>
        </div>
        {!isTrashed && (
          <Button leadingIcon={Plus} onClick={() => setFormTarget({ faq: null })}>
            New FAQ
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
          <div className="flex flex-wrap items-center gap-3">
            <SearchBar value={searchInput} onChange={setSearchInput} placeholder="Search questions…" className="sm:max-w-xs" />
            {!isTrashed && (
              <>
                <Select options={STATUS_FILTER_OPTIONS} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="sm:max-w-[10rem]" />
                <button
                  type="button"
                  onClick={() => setFeaturedOnly((v) => !v)}
                  className={`flex items-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-medium ${featuredOnly ? 'border-primary bg-primary-tint text-primary-hover' : 'border-gray-300 text-gray-600 hover:bg-gray-50'}`}
                >
                  <Star size={14} className={featuredOnly ? 'fill-primary' : ''} /> Featured only
                </button>
              </>
            )}
          </div>

          {query.isLoading ? (
            <SkeletonTable rows={PER_PAGE} columns={5} />
          ) : faqs.length === 0 ? (
            <EmptyState
              title={isTrashed ? 'Trash is empty' : 'No FAQs found'}
              description={isTrashed ? undefined : 'Try adjusting your search or filters, or add a new question.'}
            />
          ) : (
            <Table>
              <Table.Head>
                <Table.Row>
                  <Table.HeaderCell>Question</Table.HeaderCell>
                  <Table.HeaderCell>Category</Table.HeaderCell>
                  <Table.HeaderCell>Status</Table.HeaderCell>
                  <Table.HeaderCell className="text-right">Actions</Table.HeaderCell>
                </Table.Row>
              </Table.Head>
              <Table.Body>
                {faqs.map((faq, index) => (
                  <Table.Row key={faq.uuid}>
                    <Table.Cell>
                      <div className="flex items-center gap-1.5 font-medium text-gray-900">
                        {faq.question}
                        {faq.is_featured && <Star size={13} className="fill-primary text-primary" aria-label="Featured" />}
                      </div>
                      <div className="mt-0.5 line-clamp-1 max-w-md text-xs text-gray-400">{faq.answer}</div>
                    </Table.Cell>
                    <Table.Cell>{faq.category ?? '—'}</Table.Cell>
                    <Table.Cell>
                      <Badge variant={STATUS_VARIANT[faq.status]}>{faq.status}</Badge>
                    </Table.Cell>
                    <Table.Cell>
                      <div className="flex justify-end gap-1">
                        {isTrashed ? (
                          <Button size="sm" variant="ghost" leadingIcon={RotateCcw} onClick={() => handleRestore(faq)} isLoading={restoreFaq.isPending}>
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
                                  aria-label={`Move ${faq.question} up`}
                                >
                                  <ArrowUp size={15} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => move(index, 1)}
                                  disabled={index === faqs.length - 1}
                                  className="rounded-md p-2 text-gray-400 hover:bg-gray-100 hover:text-gray-700 disabled:opacity-30"
                                  aria-label={`Move ${faq.question} down`}
                                >
                                  <ArrowDown size={15} />
                                </button>
                              </>
                            )}
                            <button
                              type="button"
                              onClick={() => setFormTarget({ faq })}
                              className="rounded-md p-2 text-gray-500 hover:bg-gray-100 hover:text-gray-700"
                              aria-label={`Edit ${faq.question}`}
                            >
                              <Pencil size={16} />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDelete(faq)}
                              className="rounded-md p-2 text-gray-500 hover:bg-red-50 hover:text-red-600"
                              aria-label={`Delete ${faq.question}`}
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

      <FaqFormDrawer isOpen={Boolean(formTarget)} onClose={() => setFormTarget(null)} faq={formTarget?.faq} />

      <Modal
        isOpen={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        title="Delete FAQ?"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setConfirmDelete(null)}>
              Cancel
            </Button>
            <Button variant="danger" onClick={runDelete} isLoading={deleteFaq.isPending}>
              Delete
            </Button>
          </div>
        }
      >
        This question will be moved to trash. You can restore it later.
      </Modal>
    </div>
  )
}
