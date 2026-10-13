import { useEffect, useState } from 'react'
import { Plus, Pencil, Trash2, RotateCcw, Star, ImageOff } from 'lucide-react'
import {
  Button,
  Card,
  Table,
  Badge,
  Select,
  SearchBar,
  Pagination,
  SkeletonTable,
  EmptyState,
  Modal,
} from '@/components/ui'
import { ServiceFormDrawer } from '@/components/services/ServiceFormDrawer'
import {
  useServicesList,
  useTrashedServices,
  useDeleteService,
  useRestoreService,
  useBulkDeleteServices,
  useBulkUpdateStatus,
} from '@/hooks/useServices'
import { useToast } from '@/hooks/useToast'
import { formatCurrencyPrecise, formatDate } from '@/utils/format'

const PER_PAGE = 10
const DEALS_CATEGORY = 'Deals & Packages'

const STATUS_VARIANT = { draft: 'default', published: 'success', archived: 'warning' }

const STATUS_FILTER_OPTIONS = [
  { value: '', label: 'All statuses' },
  { value: 'draft', label: 'Draft' },
  { value: 'published', label: 'Published' },
  { value: 'archived', label: 'Archived' },
]

const BULK_STATUS_OPTIONS = [
  { value: '', label: 'Set status…' },
  { value: 'draft', label: 'Draft' },
  { value: 'published', label: 'Published' },
  { value: 'archived', label: 'Archived' },
]

const GENDER_LABEL = { female: 'Female', male: 'Male' }

/**
 * "Deals & Packages" — a dedicated section, separate from the generic
 * Services catalogue in the sidebar, even though under the hood a deal is
 * still just a Service row scoped to one fixed category (the two share the
 * same backend model/endpoints — see ServicesListPage.jsx for the general
 * case). New deals are pre-filled with that category via
 * ServiceFormDrawer's `defaultCategory`, and the category filter/column are
 * dropped here since every row already shares the same value.
 */
export function DealsListPage() {
  const [view, setView] = useState('active')
  const [page, setPage] = useState(1)
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [selected, setSelected] = useState([])
  const [bulkStatus, setBulkStatus] = useState('')
  const [formTarget, setFormTarget] = useState(null) // { deal: null|Service } while open
  const [confirmDelete, setConfirmDelete] = useState(null) // Service, or { bulk: true }

  const toast = useToast()

  useEffect(() => {
    const id = setTimeout(() => setSearch(searchInput), 400)
    return () => clearTimeout(id)
  }, [searchInput])

  useEffect(() => setPage(1), [search, statusFilter, view])
  useEffect(() => setSelected([]), [view, page])

  const params = {
    // The salon menu (website default) — never a focused branch's menu.
    catalogue: 'salon',
    page,
    per_page: PER_PAGE,
    search: search || undefined,
    'filter[status]': view === 'active' ? statusFilter || undefined : undefined,
    'filter[category]': DEALS_CATEGORY,
  }

  const activeQuery = useServicesList(params)
  const trashedQuery = useTrashedServices(params)
  const query = view === 'active' ? activeQuery : trashedQuery

  const deleteDeal = useDeleteService()
  const restoreDeal = useRestoreService()
  const bulkDelete = useBulkDeleteServices()
  const bulkUpdateStatus = useBulkUpdateStatus()

  const deals = query.data?.data ?? []
  const meta = query.data?.meta

  const allSelected = deals.length > 0 && selected.length === deals.length
  const toggleAll = () => setSelected(allSelected ? [] : deals.map((d) => d.uuid))
  const toggleOne = (uuid) =>
    setSelected((prev) => (prev.includes(uuid) ? prev.filter((id) => id !== uuid) : [...prev, uuid]))

  const runDelete = (target) => {
    if (target === 'bulk') {
      bulkDelete.mutate(selected, {
        onSuccess: (data) => {
          toast.success('Deals deleted', `${data.deleted} deal(s) removed.`)
          setSelected([])
          setConfirmDelete(null)
        },
        onError: () => toast.error('Delete failed', 'Please try again.'),
      })
    } else {
      deleteDeal.mutate(target.uuid, {
        onSuccess: () => {
          toast.success('Deal deleted', `"${target.name}" moved to trash.`)
          setConfirmDelete(null)
        },
        onError: () => toast.error('Delete failed', 'Please try again.'),
      })
    }
  }

  const handleRestore = (deal) => {
    restoreDeal.mutate(deal.uuid, {
      onSuccess: () => toast.success('Deal restored', `"${deal.name}" is active again.`),
      onError: () => toast.error('Restore failed', 'Please try again.'),
    })
  }

  const applyBulkStatus = () => {
    if (!bulkStatus || selected.length === 0) return
    bulkUpdateStatus.mutate(
      { uuids: selected, status: bulkStatus },
      {
        onSuccess: (data) => {
          toast.success('Status updated', `${data.updated} deal(s) updated.`)
          setSelected([])
          setBulkStatus('')
        },
        onError: () => toast.error('Update failed', 'Please try again.'),
      },
    )
  }

  const isTrashed = view === 'trashed'

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">Deals & Packages</h1>
          <p className="mt-1 text-sm text-gray-500">Bundled offers and packages — price, details, and a photo for each</p>
        </div>
        {!isTrashed && (
          <Button leadingIcon={Plus} onClick={() => setFormTarget({ deal: null })}>
            New Deal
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
            <SearchBar value={searchInput} onChange={setSearchInput} placeholder="Search deals…" className="sm:max-w-xs" />
            {!isTrashed && (
              <Select
                options={STATUS_FILTER_OPTIONS}
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="sm:max-w-[10rem]"
              />
            )}
          </div>

          {!isTrashed && selected.length > 0 && (
            <div className="flex flex-wrap items-center gap-3 rounded-lg bg-primary-tint px-4 py-3">
              <span className="text-sm font-medium text-primary-hover">{selected.length} selected</span>
              <div className="flex items-center gap-2">
                <Select
                  options={BULK_STATUS_OPTIONS}
                  value={bulkStatus}
                  onChange={(e) => setBulkStatus(e.target.value)}
                  className="h-9 text-xs"
                />
                <Button
                  size="sm"
                  variant="outline"
                  onClick={applyBulkStatus}
                  disabled={!bulkStatus}
                  isLoading={bulkUpdateStatus.isPending}
                >
                  Apply
                </Button>
              </div>
              <Button
                size="sm"
                variant="danger"
                leadingIcon={Trash2}
                onClick={() => setConfirmDelete({ bulk: true })}
              >
                Delete selected
              </Button>
              <button
                type="button"
                onClick={() => setSelected([])}
                className="ml-auto text-xs text-gray-500 hover:underline"
              >
                Clear selection
              </button>
            </div>
          )}

          {query.isLoading ? (
            <SkeletonTable rows={PER_PAGE} columns={7} />
          ) : deals.length === 0 ? (
            <EmptyState
              title={isTrashed ? 'Trash is empty' : 'No deals found'}
              description={isTrashed ? undefined : 'Try adjusting your search or filters, or add a new deal.'}
            />
          ) : (
            <Table>
              <Table.Head>
                <Table.Row>
                  {!isTrashed && (
                    <Table.HeaderCell className="w-10">
                      <input
                        type="checkbox"
                        checked={allSelected}
                        onChange={toggleAll}
                        className="h-4 w-4 rounded border-gray-300 text-primary focus:ring-2 focus:ring-primary/30"
                        aria-label="Select all"
                      />
                    </Table.HeaderCell>
                  )}
                  <Table.HeaderCell>Deal</Table.HeaderCell>
                  <Table.HeaderCell>Gender</Table.HeaderCell>
                  <Table.HeaderCell>Price</Table.HeaderCell>
                  <Table.HeaderCell>Duration</Table.HeaderCell>
                  <Table.HeaderCell>Status</Table.HeaderCell>
                  <Table.HeaderCell className="text-right">Actions</Table.HeaderCell>
                </Table.Row>
              </Table.Head>
              <Table.Body>
                {deals.map((deal) => (
                  <Table.Row key={deal.uuid}>
                    {!isTrashed && (
                      <Table.Cell>
                        <input
                          type="checkbox"
                          checked={selected.includes(deal.uuid)}
                          onChange={() => toggleOne(deal.uuid)}
                          className="h-4 w-4 rounded border-gray-300 text-primary focus:ring-2 focus:ring-primary/30"
                          aria-label={`Select ${deal.name}`}
                        />
                      </Table.Cell>
                    )}
                    <Table.Cell>
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-gray-100">
                          {deal.image_url ? (
                            <img src={deal.image_url} alt="" className="h-full w-full object-cover" />
                          ) : (
                            <ImageOff size={16} className="text-gray-300" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 font-medium text-gray-900">
                            {deal.name}
                            {deal.is_featured && (
                              <Star size={13} className="fill-primary text-primary" aria-label="Featured" />
                            )}
                          </div>
                          <div className="truncate text-xs text-gray-400">/{deal.slug}</div>
                        </div>
                      </div>
                    </Table.Cell>
                    <Table.Cell>
                      {deal.gender ? (
                        <Badge variant="default">{GENDER_LABEL[deal.gender]}</Badge>
                      ) : (
                        <span className="text-xs text-gray-400">—</span>
                      )}
                    </Table.Cell>
                    <Table.Cell>
                      {deal.discount_price ? (
                        <div>
                          <span className="text-gray-400 line-through">{formatCurrencyPrecise(deal.price)}</span>{' '}
                          <span className="font-medium text-gray-900">{formatCurrencyPrecise(deal.discount_price)}</span>
                        </div>
                      ) : (
                        formatCurrencyPrecise(deal.price)
                      )}
                    </Table.Cell>
                    <Table.Cell>{deal.duration_minutes ? `${deal.duration_minutes} min` : <span className="text-gray-400">—</span>}</Table.Cell>
                    <Table.Cell>
                      <Badge variant={STATUS_VARIANT[deal.status]}>{deal.status}</Badge>
                      {isTrashed && deal.deleted_at && (
                        <div className="mt-1 text-xs text-gray-400">Deleted {formatDate(deal.deleted_at)}</div>
                      )}
                    </Table.Cell>
                    <Table.Cell>
                      <div className="flex justify-end gap-1">
                        {isTrashed ? (
                          <Button
                            size="sm"
                            variant="ghost"
                            leadingIcon={RotateCcw}
                            onClick={() => handleRestore(deal)}
                            isLoading={restoreDeal.isPending}
                          >
                            Restore
                          </Button>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => setFormTarget({ deal })}
                              className="rounded-md p-2 text-gray-500 hover:bg-gray-100 hover:text-gray-700"
                              aria-label={`Edit ${deal.name}`}
                              title="Edit"
                            >
                              <Pencil size={16} />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDelete(deal)}
                              className="rounded-md p-2 text-gray-500 hover:bg-red-50 hover:text-red-600"
                              aria-label={`Delete ${deal.name}`}
                              title="Delete"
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

      <ServiceFormDrawer
        isOpen={Boolean(formTarget)}
        onClose={() => setFormTarget(null)}
        service={formTarget?.deal}
        defaultCategory={DEALS_CATEGORY}
        entityLabel="Deal"
      />

      <Modal
        isOpen={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        title="Delete deal?"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setConfirmDelete(null)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={() => runDelete(confirmDelete?.bulk ? 'bulk' : confirmDelete)}
              isLoading={deleteDeal.isPending || bulkDelete.isPending}
            >
              Delete
            </Button>
          </div>
        }
      >
        {confirmDelete?.bulk
          ? `This will delete ${selected.length} selected deal(s). You can restore them later from the Trashed view.`
          : `"${confirmDelete?.name}" will be moved to trash. You can restore it later from the Trashed view.`}
      </Modal>
    </div>
  )
}
