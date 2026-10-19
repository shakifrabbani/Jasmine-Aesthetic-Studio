import { useEffect, useMemo, useState } from 'react'
import { Plus, Pencil, Trash2, RotateCcw, FlaskConical, CheckCircle2, XCircle, History } from 'lucide-react'
import { Button, Card, Table, Badge, Select, SearchBar, Pagination, SkeletonTable, EmptyState, Modal, Input } from '@/components/ui'
import { CouponFormDrawer } from '@/components/coupons/CouponFormDrawer'
import { CouponRedemptionsDrawer } from '@/components/coupons/CouponRedemptionsDrawer'
import { useCouponsList, useTrashedCoupons, useDeleteCoupon, useRestoreCoupon, useValidateCoupon } from '@/hooks/useCoupons'
import { useRole } from '@/hooks/useRole'
import { useToast } from '@/hooks/useToast'
import { formatCurrencyPrecise, formatDateTime } from '@/utils/format'

const PER_PAGE = 10

const STATUS_VARIANT = { active: 'success', inactive: 'default' }

const STATUS_FILTER_OPTIONS = [
  { value: '', label: 'All statuses' },
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' },
]

function discountLabel(coupon) {
  return coupon.discount_type === 'percentage' ? `${coupon.discount_value}% off` : `${formatCurrencyPrecise(coupon.discount_value)} off`
}

function TestCouponModal({ isOpen, onClose }) {
  const [code, setCode] = useState('')
  const [amount, setAmount] = useState('')
  const validateCoupon = useValidateCoupon()

  useEffect(() => {
    if (!isOpen) return
    setCode('')
    setAmount('')
    validateCoupon.reset()
  }, [isOpen]) // eslint-disable-line react-hooks/exhaustive-deps

  const runTest = () => {
    if (!code.trim()) return
    validateCoupon.mutate({ code: code.trim(), order_amount: amount ? Number(amount) : undefined })
  }

  const result = validateCoupon.data

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Test a Coupon">
      <div className="space-y-4">
        <Input label="Coupon Code" value={code} onChange={(e) => setCode(e.target.value)} placeholder="e.g. SAVE20" />
        <Input label="Order Amount" type="number" step="0.01" min="0" value={amount} onChange={(e) => setAmount(e.target.value)} helperText="Optional" />
        <Button onClick={runTest} isLoading={validateCoupon.isPending} disabled={!code.trim()} className="w-full">
          Check Coupon
        </Button>

        {result && (
          <div className={`flex items-start gap-2 rounded-lg p-3 text-sm ${result.valid ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}`}>
            {result.valid ? <CheckCircle2 size={18} className="shrink-0" /> : <XCircle size={18} className="shrink-0" />}
            <div>
              {result.valid ? (
                <p>
                  Valid — discount amount: <strong>{formatCurrencyPrecise(result.discount_amount)}</strong>
                </p>
              ) : (
                <p>{result.reason}</p>
              )}
            </div>
          </div>
        )}
      </div>
    </Modal>
  )
}

export function CouponsListPage() {
  const [view, setView] = useState('active')
  const [page, setPage] = useState(1)
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [formTarget, setFormTarget] = useState(null)
  const [confirmDelete, setConfirmDelete] = useState(null)
  const [testModalOpen, setTestModalOpen] = useState(false)
  const [historyFor, setHistoryFor] = useState(null)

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

  const activeQuery = useCouponsList(params)
  const trashedQuery = useTrashedCoupons(params)
  const query = view === 'active' ? activeQuery : trashedQuery

  const deleteCoupon = useDeleteCoupon()
  const restoreCoupon = useRestoreCoupon()

  const coupons = query.data?.data ?? []
  const meta = query.data?.meta
  const isTrashed = view === 'trashed'
  const { isSuperAdmin } = useRole()

  const runDelete = () => {
    deleteCoupon.mutate(confirmDelete.uuid, {
      onSuccess: () => {
        toast.success('Coupon deleted', `"${confirmDelete.code}" moved to trash.`)
        setConfirmDelete(null)
      },
      onError: () => toast.error('Delete failed', 'Please try again.'),
    })
  }

  const handleRestore = (coupon) => {
    restoreCoupon.mutate(coupon.uuid, {
      onSuccess: () => toast.success('Coupon restored', `"${coupon.code}" is active again.`),
      onError: () => toast.error('Restore failed', 'Please try again.'),
    })
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">Coupons</h1>
          <p className="mt-1 text-sm text-gray-500">
            {isSuperAdmin
              ? 'Discount codes — the only way a bill is discounted. Branch admins can add their own branch’s.'
              : 'Your branch’s discount codes — the only way a bill is discounted. The salon’s coupons are shown too; only the owner can change those.'}
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" leadingIcon={FlaskConical} onClick={() => setTestModalOpen(true)}>
            Test Coupon
          </Button>
          {!isTrashed && (
            <Button leadingIcon={Plus} onClick={() => setFormTarget({ coupon: null })}>
              New Coupon
            </Button>
          )}
        </div>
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
            <SearchBar value={searchInput} onChange={setSearchInput} placeholder="Search by code…" className="sm:max-w-xs" />
            {!isTrashed && (
              <Select options={STATUS_FILTER_OPTIONS} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="sm:max-w-[10rem]" />
            )}
          </div>

          {query.isLoading ? (
            <SkeletonTable rows={PER_PAGE} columns={6} />
          ) : coupons.length === 0 ? (
            <EmptyState
              title={isTrashed ? 'Trash is empty' : 'No coupons found'}
              description={isTrashed ? undefined : 'Try adjusting your search or filters, or add a new coupon.'}
            />
          ) : (
            <Table>
              <Table.Head>
                <Table.Row>
                  <Table.HeaderCell>Code</Table.HeaderCell>
                  <Table.HeaderCell>Discount</Table.HeaderCell>
                  <Table.HeaderCell>Expiry</Table.HeaderCell>
                  <Table.HeaderCell>Usage</Table.HeaderCell>
                  <Table.HeaderCell>Status</Table.HeaderCell>
                  <Table.HeaderCell className="text-right">Actions</Table.HeaderCell>
                </Table.Row>
              </Table.Head>
              <Table.Body>
                {coupons.map((coupon) => (
                  <Table.Row key={coupon.uuid}>
                    <Table.Cell>
                      <span className="font-mono font-medium text-gray-900">{coupon.code}</span>
                      {coupon.is_expired && <Badge variant="danger" className="ml-2">expired</Badge>}
                      {coupon.name && <p className="text-xs text-gray-500">{coupon.name}</p>}
                      {coupon.owner_branch ? (
                        <p className="text-xs text-gray-500">{isSuperAdmin ? `${coupon.owner_branch.name}’s own coupon` : 'Your branch’s coupon'}</p>
                      ) : coupon.branches?.length > 0 ? (
                        <p className="text-xs text-gray-500">Salon coupon · only at {coupon.branches.map((b) => b.name).join(', ')}</p>
                      ) : (
                        !isSuperAdmin && <p className="text-xs text-gray-500">Salon coupon · every branch</p>
                      )}
                    </Table.Cell>
                    <Table.Cell>{discountLabel(coupon)}</Table.Cell>
                    <Table.Cell>{coupon.expires_at ? formatDateTime(coupon.expires_at) : 'Never'}</Table.Cell>
                    <Table.Cell>
                      {coupon.usage_count}
                      {coupon.usage_limit ? ` / ${coupon.usage_limit}` : ''}
                      {coupon.usage_limit === 1 && <span className="ml-1 text-xs text-gray-500">(one-time)</span>}
                    </Table.Cell>
                    <Table.Cell>
                      <Badge variant={STATUS_VARIANT[coupon.status]}>{coupon.status}</Badge>
                    </Table.Cell>
                    <Table.Cell>
                      <div className="flex justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => setHistoryFor(coupon)}
                          className="rounded-md p-2 text-gray-500 hover:bg-gray-100 hover:text-gray-700"
                          aria-label={`Uses of ${coupon.code}`}
                          title="Uses"
                        >
                          <History size={16} />
                        </button>
                        {!coupon.can_manage ? null : isTrashed ? (
                          <Button size="sm" variant="ghost" leadingIcon={RotateCcw} onClick={() => handleRestore(coupon)} isLoading={restoreCoupon.isPending}>
                            Restore
                          </Button>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => setFormTarget({ coupon })}
                              className="rounded-md p-2 text-gray-500 hover:bg-gray-100 hover:text-gray-700"
                              aria-label={`Edit ${coupon.code}`}
                            >
                              <Pencil size={16} />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDelete(coupon)}
                              className="rounded-md p-2 text-gray-500 hover:bg-red-50 hover:text-red-600"
                              aria-label={`Delete ${coupon.code}`}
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

      <CouponFormDrawer isOpen={Boolean(formTarget)} onClose={() => setFormTarget(null)} coupon={formTarget?.coupon} />
      <TestCouponModal isOpen={testModalOpen} onClose={() => setTestModalOpen(false)} />
      <CouponRedemptionsDrawer coupon={historyFor} onClose={() => setHistoryFor(null)} />

      <Modal
        isOpen={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        title="Delete coupon?"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setConfirmDelete(null)}>
              Cancel
            </Button>
            <Button variant="danger" onClick={runDelete} isLoading={deleteCoupon.isPending}>
              Delete
            </Button>
          </div>
        }
      >
        {`"${confirmDelete?.code}" will be moved to trash. You can restore it later from the Trashed view.`}
      </Modal>
    </div>
  )
}
