import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Plus, Pencil, Trash2, Eye, Download, UserRound, Gem } from 'lucide-react'
import { Button, Card, Table, Badge, Select, SearchBar, Pagination, SkeletonTable, EmptyState, Modal } from '@/components/ui'
import { CustomerFormDrawer } from '@/components/customers/CustomerFormDrawer'
import { useCustomersList, useDeleteCustomer, useExportCustomersCsv } from '@/hooks/useCustomers'
import { useToast } from '@/hooks/useToast'
import { formatCurrencyPrecise } from '@/utils/format'
import { ROUTES } from '@/constants/routes'

const PER_PAGE = 10
const TIER_VARIANT = { none: 'default', bronze: 'warning', silver: 'info', gold: 'primary' }
const TIER_FILTER_OPTIONS = [
  { value: '', label: 'All tiers' },
  { value: 'none', label: 'None' },
  { value: 'bronze', label: 'Bronze' },
  { value: 'silver', label: 'Silver' },
  { value: 'gold', label: 'Gold' },
]

export function CustomersListPage() {
  const [page, setPage] = useState(1)
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [tierFilter, setTierFilter] = useState('')
  const [formTarget, setFormTarget] = useState(null)
  const [confirmDelete, setConfirmDelete] = useState(null)

  const toast = useToast()
  const navigate = useNavigate()

  useEffect(() => {
    const id = setTimeout(() => setSearch(searchInput), 400)
    return () => clearTimeout(id)
  }, [searchInput])

  useEffect(() => setPage(1), [search, tierFilter])

  const params = useMemo(
    () => ({ page, per_page: PER_PAGE, search: search || undefined, 'filter[membership_tier]': tierFilter || undefined }),
    [page, search, tierFilter],
  )

  const query = useCustomersList(params)
  const deleteCustomer = useDeleteCustomer()
  const exportCsv = useExportCustomersCsv()

  const customers = query.data?.data ?? []
  const meta = query.data?.meta

  const runDelete = () => {
    deleteCustomer.mutate(confirmDelete.uuid, {
      onSuccess: () => {
        toast.success('Customer deleted', `"${confirmDelete.name}" has been removed.`)
        setConfirmDelete(null)
      },
      onError: () => toast.error('Delete failed', 'Please try again.'),
    })
  }

  const handleExport = () => {
    exportCsv.mutate(
      { search: search || undefined, 'filter[membership_tier]': tierFilter || undefined },
      {
        onSuccess: () => toast.success('Export started', 'Your CSV download should begin shortly.'),
        onError: () => toast.error('Export failed', 'Please try again.'),
      },
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">Customers</h1>
          <p className="mt-1 text-sm text-gray-500">Manage customers, memberships, and rewards</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" leadingIcon={Download} onClick={handleExport} isLoading={exportCsv.isPending}>
            Export CSV
          </Button>
          <Button leadingIcon={Plus} onClick={() => setFormTarget({ customer: null })}>
            New Customer
          </Button>
        </div>
      </div>

      <Card>
        <Card.Body className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <SearchBar value={searchInput} onChange={setSearchInput} placeholder="Search customers…" className="sm:max-w-xs" />
            <Select
              options={TIER_FILTER_OPTIONS}
              value={tierFilter}
              onChange={(e) => setTierFilter(e.target.value)}
              className="sm:max-w-[10rem]"
            />
          </div>

          {query.isLoading ? (
            <SkeletonTable rows={PER_PAGE} columns={6} />
          ) : customers.length === 0 ? (
            <EmptyState title="No customers found" description="Try adjusting your search or filters, or add a new customer." />
          ) : (
            <Table>
              <Table.Head>
                <Table.Row>
                  <Table.HeaderCell>Customer</Table.HeaderCell>
                  <Table.HeaderCell>Membership</Table.HeaderCell>
                  <Table.HeaderCell>Points</Table.HeaderCell>
                  <Table.HeaderCell>Bookings</Table.HeaderCell>
                  <Table.HeaderCell>Total Spent</Table.HeaderCell>
                  <Table.HeaderCell className="text-right">Actions</Table.HeaderCell>
                </Table.Row>
              </Table.Head>
              <Table.Body>
                {customers.map((customer) => (
                  <Table.Row key={customer.uuid}>
                    <Table.Cell>
                      <div className="flex items-center gap-3">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gray-100">
                          <UserRound size={16} className="text-gray-400" />
                        </div>
                        <div className="min-w-0">
                          <div className="font-medium text-gray-900">{customer.name}</div>
                          <div className="truncate text-xs text-gray-400">{customer.email ?? customer.phone}</div>
                        </div>
                      </div>
                    </Table.Cell>
                    <Table.Cell>
                      <Badge variant={TIER_VARIANT[customer.membership_tier]}>{customer.membership_tier}</Badge>
                    </Table.Cell>
                    <Table.Cell>
                      <span className="inline-flex items-center gap-1">
                        <Gem size={12} className="text-primary" />
                        {customer.reward_points}
                      </span>
                    </Table.Cell>
                    <Table.Cell>{customer.bookings_count ?? 0}</Table.Cell>
                    <Table.Cell>{formatCurrencyPrecise(customer.total_spent)}</Table.Cell>
                    <Table.Cell>
                      <div className="flex justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => navigate(ROUTES.CUSTOMER_PROFILE.replace(':uuid', customer.uuid))}
                          className="rounded-md p-2 text-gray-500 hover:bg-gray-100 hover:text-gray-700"
                          aria-label={`View ${customer.name}`}
                          title="Profile, history, invoices, reviews & points"
                        >
                          <Eye size={16} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setFormTarget({ customer })}
                          className="rounded-md p-2 text-gray-500 hover:bg-gray-100 hover:text-gray-700"
                          aria-label={`Edit ${customer.name}`}
                        >
                          <Pencil size={16} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(customer)}
                          className="rounded-md p-2 text-gray-500 hover:bg-red-50 hover:text-red-600"
                          aria-label={`Delete ${customer.name}`}
                        >
                          <Trash2 size={16} />
                        </button>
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

      <CustomerFormDrawer isOpen={Boolean(formTarget)} onClose={() => setFormTarget(null)} customer={formTarget?.customer} />

      <Modal
        isOpen={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        title="Delete customer?"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setConfirmDelete(null)}>
              Cancel
            </Button>
            <Button variant="danger" onClick={runDelete} isLoading={deleteCustomer.isPending}>
              Delete
            </Button>
          </div>
        }
      >
        {`"${confirmDelete?.name}" will be permanently deleted.`}
      </Modal>
    </div>
  )
}
