import { useEffect, useMemo, useState } from 'react'
import { Plus, Pencil, Trash2, RotateCcw, Copy, Star, ArrowUp, ArrowDown, Award } from 'lucide-react'
import { Button, Card, Table, Badge, Select, SearchBar, Pagination, SkeletonTable, EmptyState, Modal } from '@/components/ui'
import { PricingPlanFormDrawer } from '@/components/pricing-plans/PricingPlanFormDrawer'
import {
  usePricingPlansList,
  useTrashedPricingPlans,
  useDeletePricingPlan,
  useRestorePricingPlan,
  useDuplicatePricingPlan,
  useReorderPricingPlans,
  useBulkDeletePricingPlans,
  useBulkUpdatePricingPlanStatus,
} from '@/hooks/usePricingPlans'
import { useToast } from '@/hooks/useToast'
import { formatCurrencyPrecise } from '@/utils/format'

const PER_PAGE = 20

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

const BILLING_LABEL = { monthly: '/mo', quarterly: '/qtr', yearly: '/yr', one_time: ' one-time' }

export function PricingPlansListPage() {
  const [view, setView] = useState('active')
  const [page, setPage] = useState(1)
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [selected, setSelected] = useState([])
  const [bulkStatus, setBulkStatus] = useState('')
  const [formTarget, setFormTarget] = useState(null)
  const [confirmDelete, setConfirmDelete] = useState(null)

  const toast = useToast()

  useEffect(() => {
    const id = setTimeout(() => setSearch(searchInput), 400)
    return () => clearTimeout(id)
  }, [searchInput])

  useEffect(() => setPage(1), [search, statusFilter, view])
  useEffect(() => setSelected([]), [view, page])

  const params = useMemo(
    () => ({
      page,
      per_page: PER_PAGE,
      search: search || undefined,
      'filter[status]': view === 'active' ? statusFilter || undefined : undefined,
    }),
    [page, search, statusFilter, view],
  )

  const activeQuery = usePricingPlansList(params)
  const trashedQuery = useTrashedPricingPlans(params)
  const query = view === 'active' ? activeQuery : trashedQuery

  const deletePlan = useDeletePricingPlan()
  const restorePlan = useRestorePricingPlan()
  const duplicatePlan = useDuplicatePricingPlan()
  const reorderPlans = useReorderPricingPlans()
  const bulkDelete = useBulkDeletePricingPlans()
  const bulkUpdateStatus = useBulkUpdatePricingPlanStatus()

  const plans = query.data?.data ?? []
  const meta = query.data?.meta
  const isTrashed = view === 'trashed'
  // Reordering only makes sense against the plain, unfiltered, sorted-by-
  // order view — with search/status filters active the visible rows aren't
  // "the whole list in order" so swapping their positions would be
  // confusing (and would silently reshuffle plans the admin can't see).
  const canReorder = !isTrashed && !search && !statusFilter

  const allSelected = plans.length > 0 && selected.length === plans.length
  const toggleAll = () => setSelected(allSelected ? [] : plans.map((p) => p.uuid))
  const toggleOne = (uuid) =>
    setSelected((prev) => (prev.includes(uuid) ? prev.filter((id) => id !== uuid) : [...prev, uuid]))

  const runDelete = (target) => {
    if (target === 'bulk') {
      bulkDelete.mutate(selected, {
        onSuccess: (data) => {
          toast.success('Pricing plans deleted', `${data.deleted} plan(s) removed.`)
          setSelected([])
          setConfirmDelete(null)
        },
        onError: () => toast.error('Delete failed', 'Please try again.'),
      })
    } else {
      deletePlan.mutate(target.uuid, {
        onSuccess: () => {
          toast.success('Pricing plan deleted', `"${target.name}" moved to trash.`)
          setConfirmDelete(null)
        },
        onError: () => toast.error('Delete failed', 'Please try again.'),
      })
    }
  }

  const handleRestore = (plan) => {
    restorePlan.mutate(plan.uuid, {
      onSuccess: () => toast.success('Pricing plan restored', `"${plan.name}" is active again.`),
      onError: () => toast.error('Restore failed', 'Please try again.'),
    })
  }

  const handleDuplicate = (plan) => {
    duplicatePlan.mutate(plan.uuid, {
      onSuccess: () => toast.success('Pricing plan duplicated', `A draft copy of "${plan.name}" was created.`),
      onError: () => toast.error('Duplicate failed', 'Please try again.'),
    })
  }

  const move = (index, direction) => {
    const target = index + direction
    if (target < 0 || target >= plans.length) return
    const reordered = [...plans]
    ;[reordered[index], reordered[target]] = [reordered[target], reordered[index]]
    reorderPlans.mutate(
      reordered.map((p) => p.uuid),
      { onError: () => toast.error('Reorder failed', 'Please try again.') },
    )
  }

  const applyBulkStatus = () => {
    if (!bulkStatus || selected.length === 0) return
    bulkUpdateStatus.mutate(
      { uuids: selected, status: bulkStatus },
      {
        onSuccess: (data) => {
          toast.success('Status updated', `${data.updated} plan(s) updated.`)
          setSelected([])
          setBulkStatus('')
        },
        onError: () => toast.error('Update failed', 'Please try again.'),
      },
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">Pricing Plans</h1>
          <p className="mt-1 text-sm text-gray-500">Manage the plans shown on the public pricing page</p>
        </div>
        {!isTrashed && (
          <Button leadingIcon={Plus} onClick={() => setFormTarget({ plan: null })}>
            Add Pricing Plan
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
            <SearchBar value={searchInput} onChange={setSearchInput} placeholder="Search plans…" className="sm:max-w-xs" />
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
                <Button size="sm" variant="outline" onClick={applyBulkStatus} disabled={!bulkStatus} isLoading={bulkUpdateStatus.isPending}>
                  Apply
                </Button>
              </div>
              <Button size="sm" variant="danger" leadingIcon={Trash2} onClick={() => setConfirmDelete({ bulk: true })}>
                Delete selected
              </Button>
              <button type="button" onClick={() => setSelected([])} className="ml-auto text-xs text-gray-500 hover:underline">
                Clear selection
              </button>
            </div>
          )}

          {query.isLoading ? (
            <SkeletonTable rows={PER_PAGE} columns={7} />
          ) : plans.length === 0 ? (
            <EmptyState
              title={isTrashed ? 'Trash is empty' : 'No pricing plans found'}
              description={isTrashed ? undefined : 'Try adjusting your search or filters, or add a new plan.'}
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
                  <Table.HeaderCell>Plan</Table.HeaderCell>
                  <Table.HeaderCell>Price</Table.HeaderCell>
                  <Table.HeaderCell>Billing</Table.HeaderCell>
                  <Table.HeaderCell>Status</Table.HeaderCell>
                  <Table.HeaderCell className="text-right">Actions</Table.HeaderCell>
                </Table.Row>
              </Table.Head>
              <Table.Body>
                {plans.map((plan, index) => (
                  <Table.Row key={plan.uuid}>
                    {!isTrashed && (
                      <Table.Cell>
                        <input
                          type="checkbox"
                          checked={selected.includes(plan.uuid)}
                          onChange={() => toggleOne(plan.uuid)}
                          className="h-4 w-4 rounded border-gray-300 text-primary focus:ring-2 focus:ring-primary/30"
                          aria-label={`Select ${plan.name}`}
                        />
                      </Table.Cell>
                    )}
                    <Table.Cell>
                      <div className="flex items-center gap-1.5 font-medium text-gray-900">
                        {plan.name}
                        {plan.is_popular && <Award size={13} className="fill-primary text-primary" aria-label="Most popular" />}
                        {plan.is_featured && <Star size={13} className="fill-amber-400 text-amber-400" aria-label="Featured" />}
                      </div>
                      <div className="truncate text-xs text-gray-400">/{plan.slug}</div>
                    </Table.Cell>
                    <Table.Cell>{formatCurrencyPrecise(plan.price)}</Table.Cell>
                    <Table.Cell className="capitalize">{plan.billing_period.replace('_', ' ')}{BILLING_LABEL[plan.billing_period]}</Table.Cell>
                    <Table.Cell>
                      <Badge variant={STATUS_VARIANT[plan.status]}>{plan.status}</Badge>
                    </Table.Cell>
                    <Table.Cell>
                      <div className="flex justify-end gap-1">
                        {isTrashed ? (
                          <Button size="sm" variant="ghost" leadingIcon={RotateCcw} onClick={() => handleRestore(plan)} isLoading={restorePlan.isPending}>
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
                                  aria-label={`Move ${plan.name} up`}
                                >
                                  <ArrowUp size={15} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => move(index, 1)}
                                  disabled={index === plans.length - 1}
                                  className="rounded-md p-2 text-gray-400 hover:bg-gray-100 hover:text-gray-700 disabled:opacity-30"
                                  aria-label={`Move ${plan.name} down`}
                                >
                                  <ArrowDown size={15} />
                                </button>
                              </>
                            )}
                            <button
                              type="button"
                              onClick={() => handleDuplicate(plan)}
                              className="rounded-md p-2 text-gray-500 hover:bg-gray-100 hover:text-gray-700"
                              aria-label={`Duplicate ${plan.name}`}
                            >
                              <Copy size={16} />
                            </button>
                            <button
                              type="button"
                              onClick={() => setFormTarget({ plan })}
                              className="rounded-md p-2 text-gray-500 hover:bg-gray-100 hover:text-gray-700"
                              aria-label={`Edit ${plan.name}`}
                            >
                              <Pencil size={16} />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDelete(plan)}
                              className="rounded-md p-2 text-gray-500 hover:bg-red-50 hover:text-red-600"
                              aria-label={`Delete ${plan.name}`}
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

      <PricingPlanFormDrawer isOpen={Boolean(formTarget)} onClose={() => setFormTarget(null)} plan={formTarget?.plan} />

      <Modal
        isOpen={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        title="Delete pricing plan?"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setConfirmDelete(null)}>
              Cancel
            </Button>
            <Button variant="danger" onClick={() => runDelete(confirmDelete?.bulk ? 'bulk' : confirmDelete)} isLoading={deletePlan.isPending || bulkDelete.isPending}>
              Delete
            </Button>
          </div>
        }
      >
        {confirmDelete?.bulk
          ? `This will delete ${selected.length} selected plan(s). You can restore them later from the Trashed view.`
          : `"${confirmDelete?.name}" will be moved to trash. You can restore it later from the Trashed view.`}
      </Modal>
    </div>
  )
}
