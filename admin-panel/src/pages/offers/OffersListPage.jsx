import { useEffect, useMemo, useState } from 'react'
import { Plus, Pencil, Trash2, RotateCcw, Copy, Power, PowerOff, Star, ImageOff } from 'lucide-react'
import { Button, Card, Table, Badge, Select, SearchBar, Pagination, SkeletonTable, EmptyState, Modal } from '@/components/ui'
import { OfferFormDrawer } from '@/components/offers/OfferFormDrawer'
import {
  useOffersList,
  useTrashedOffers,
  useDeleteOffer,
  useRestoreOffer,
  useDuplicateOffer,
  useActivateOffer,
  useDeactivateOffer,
} from '@/hooks/useOffers'
import { useToast } from '@/hooks/useToast'
import { formatCurrencyPrecise, formatDate } from '@/utils/format'

const PER_PAGE = 10

const AVAILABILITY_VARIANT = { inactive: 'danger', upcoming: 'info', active: 'success', expired: 'default' }

const STATUS_FILTER_OPTIONS = [
  { value: '', label: 'All statuses' },
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' },
]

function discountLabel(offer) {
  return offer.discount_type === 'percentage' ? `${offer.discount_value}% off` : `${formatCurrencyPrecise(offer.discount_value)} off`
}

export function OffersListPage() {
  const [view, setView] = useState('active')
  const [page, setPage] = useState(1)
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [formTarget, setFormTarget] = useState(null)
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

  const activeQuery = useOffersList(params)
  const trashedQuery = useTrashedOffers(params)
  const query = view === 'active' ? activeQuery : trashedQuery

  const deleteOffer = useDeleteOffer()
  const restoreOffer = useRestoreOffer()
  const duplicateOffer = useDuplicateOffer()
  const activateOffer = useActivateOffer()
  const deactivateOffer = useDeactivateOffer()

  const offers = query.data?.data ?? []
  const meta = query.data?.meta
  const isTrashed = view === 'trashed'

  const runDelete = () => {
    deleteOffer.mutate(confirmDelete.uuid, {
      onSuccess: () => {
        toast.success('Offer deleted', `"${confirmDelete.name}" moved to trash.`)
        setConfirmDelete(null)
      },
      onError: () => toast.error('Delete failed', 'Please try again.'),
    })
  }

  const handleRestore = (offer) => {
    restoreOffer.mutate(offer.uuid, {
      onSuccess: () => toast.success('Offer restored', `"${offer.name}" is active again.`),
      onError: () => toast.error('Restore failed', 'Please try again.'),
    })
  }

  const handleDuplicate = (offer) => {
    duplicateOffer.mutate(offer.uuid, {
      onSuccess: () => toast.success('Offer duplicated', `An inactive copy of "${offer.name}" was created.`),
      onError: () => toast.error('Duplicate failed', 'Please try again.'),
    })
  }

  const handleToggleStatus = (offer) => {
    const mutation = offer.status === 'active' ? deactivateOffer : activateOffer
    mutation.mutate(offer.uuid, {
      onSuccess: () => toast.success(offer.status === 'active' ? 'Offer deactivated' : 'Offer activated'),
      onError: () => toast.error('Update failed', 'Please try again.'),
    })
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">Offers</h1>
          <p className="mt-1 text-sm text-gray-500">Manage promotional offers shown on the salon website</p>
        </div>
        {!isTrashed && (
          <Button leadingIcon={Plus} onClick={() => setFormTarget({ offer: null })}>
            New Offer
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
            <SearchBar value={searchInput} onChange={setSearchInput} placeholder="Search offers…" className="sm:max-w-xs" />
            {!isTrashed && (
              <Select options={STATUS_FILTER_OPTIONS} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="sm:max-w-[10rem]" />
            )}
          </div>

          {query.isLoading ? (
            <SkeletonTable rows={PER_PAGE} columns={6} />
          ) : offers.length === 0 ? (
            <EmptyState
              title={isTrashed ? 'Trash is empty' : 'No offers found'}
              description={isTrashed ? undefined : 'Try adjusting your search or filters, or add a new offer.'}
            />
          ) : (
            <Table>
              <Table.Head>
                <Table.Row>
                  <Table.HeaderCell>Offer</Table.HeaderCell>
                  <Table.HeaderCell>Discount</Table.HeaderCell>
                  <Table.HeaderCell>Window</Table.HeaderCell>
                  <Table.HeaderCell>Usage</Table.HeaderCell>
                  <Table.HeaderCell>Availability</Table.HeaderCell>
                  <Table.HeaderCell className="text-right">Actions</Table.HeaderCell>
                </Table.Row>
              </Table.Head>
              <Table.Body>
                {offers.map((offer) => (
                  <Table.Row key={offer.uuid}>
                    <Table.Cell>
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-gray-100">
                          {offer.thumbnail_url ? (
                            <img src={offer.thumbnail_url} alt="" className="h-full w-full object-cover" />
                          ) : (
                            <ImageOff size={16} className="text-gray-300" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 font-medium text-gray-900">
                            {offer.name}
                            {offer.is_featured && <Star size={13} className="fill-primary text-primary" aria-label="Featured" />}
                          </div>
                          {offer.coupon_code && <div className="truncate text-xs text-gray-400">Code: {offer.coupon_code}</div>}
                        </div>
                      </div>
                    </Table.Cell>
                    <Table.Cell>{discountLabel(offer)}</Table.Cell>
                    <Table.Cell>
                      <div className="text-xs text-gray-600">
                        {formatDate(offer.starts_at)} – {formatDate(offer.ends_at)}
                      </div>
                    </Table.Cell>
                    <Table.Cell>
                      {offer.usage_count}
                      {offer.usage_limit ? ` / ${offer.usage_limit}` : ''}
                    </Table.Cell>
                    <Table.Cell>
                      <Badge variant={AVAILABILITY_VARIANT[offer.availability]}>{offer.availability}</Badge>
                    </Table.Cell>
                    <Table.Cell>
                      <div className="flex justify-end gap-1">
                        {isTrashed ? (
                          <Button size="sm" variant="ghost" leadingIcon={RotateCcw} onClick={() => handleRestore(offer)} isLoading={restoreOffer.isPending}>
                            Restore
                          </Button>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => handleToggleStatus(offer)}
                              className={`rounded-md p-2 hover:bg-gray-100 ${offer.status === 'active' ? 'text-amber-600' : 'text-green-600'}`}
                              aria-label={offer.status === 'active' ? `Deactivate ${offer.name}` : `Activate ${offer.name}`}
                            >
                              {offer.status === 'active' ? <PowerOff size={16} /> : <Power size={16} />}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDuplicate(offer)}
                              className="rounded-md p-2 text-gray-500 hover:bg-gray-100 hover:text-gray-700"
                              aria-label={`Duplicate ${offer.name}`}
                            >
                              <Copy size={16} />
                            </button>
                            <button
                              type="button"
                              onClick={() => setFormTarget({ offer })}
                              className="rounded-md p-2 text-gray-500 hover:bg-gray-100 hover:text-gray-700"
                              aria-label={`Edit ${offer.name}`}
                            >
                              <Pencil size={16} />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDelete(offer)}
                              className="rounded-md p-2 text-gray-500 hover:bg-red-50 hover:text-red-600"
                              aria-label={`Delete ${offer.name}`}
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

      <OfferFormDrawer isOpen={Boolean(formTarget)} onClose={() => setFormTarget(null)} offer={formTarget?.offer} />

      <Modal
        isOpen={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        title="Delete offer?"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setConfirmDelete(null)}>
              Cancel
            </Button>
            <Button variant="danger" onClick={runDelete} isLoading={deleteOffer.isPending}>
              Delete
            </Button>
          </div>
        }
      >
        {`"${confirmDelete?.name}" will be moved to trash. You can restore it later from the Trashed view.`}
      </Modal>
    </div>
  )
}
