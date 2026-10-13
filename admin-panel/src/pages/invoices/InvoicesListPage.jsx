import { useUrlFilter } from '@/hooks/useUrlFilter'
import { useEffect, useMemo, useState } from 'react'
import { Eye, Trash2, RotateCcw, Download, AlertCircle } from 'lucide-react'
import { Button, Card, Table, Badge, Select, SearchBar, Pagination, SkeletonTable, EmptyState, Modal } from '@/components/ui'
import { InvoiceDetailsDrawer } from '@/components/invoices/InvoiceDetailsDrawer'
import { useInvoicesList, useTrashedInvoices, useDeleteInvoice, useRestoreInvoice, useExportInvoicesCsv } from '@/hooks/useInvoices'
import { useToast } from '@/hooks/useToast'
import { formatCurrencyPrecise, formatDate } from '@/utils/format'
import { useRole } from '@/hooks/useRole'
import { useBranchFocus } from '@/hooks/useBranches'
import { BranchBadge } from '@/components/branches/BranchBadge'

const PER_PAGE = 10
const STATUS_VARIANT = { unpaid: 'warning', partially_paid: 'info', paid: 'success', refunded: 'default', cancelled: 'danger' }
const STATUS_FILTER_OPTIONS = [
  { value: '', label: 'All statuses' },
  { value: 'due', label: 'Outstanding' },
  { value: 'unpaid', label: 'Unpaid' },
  { value: 'partially_paid', label: 'Partially Paid' },
  { value: 'paid', label: 'Paid' },
  { value: 'refunded', label: 'Refunded' },
]
const INVOICE_SOURCES = ['kiosk', 'admin']

export function InvoicesListPage() {
  const [view, setView] = useState('active')
  const [page, setPage] = useState(1)
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useUrlFilter('status')
  const [dateFrom, setDateFrom] = useUrlFilter('date_from')
  const [dateTo, setDateTo] = useUrlFilter('date_to')
  // Set only by dashboard links whose figure counts one source (the POS
  // dashboard's till sales); the page itself lists every bill.
  const [sourceFilter] = useUrlFilter('source')
  const [detailsUuid, setDetailsUuid] = useState(null)
  const [confirmDelete, setConfirmDelete] = useState(null)

  const toast = useToast()
  const { isSuperAdmin } = useRole()
  const { showBranchColumn, selectedBranch } = useBranchFocus()

  useEffect(() => {
    const id = setTimeout(() => setSearch(searchInput), 400)
    return () => clearTimeout(id)
  }, [searchInput])

  useEffect(() => setPage(1), [search, statusFilter, dateFrom, dateTo, sourceFilter, view])

  const params = useMemo(
    () => ({
      page,
      per_page: PER_PAGE,
      'filter[source]': INVOICE_SOURCES.includes(sourceFilter) ? sourceFilter : undefined,
      sort_by: 'created_at',
      sort_dir: 'desc',
      search: search || undefined,
      'filter[payment_status]': statusFilter === 'due' ? undefined : statusFilter || undefined,
      'filter[due]': statusFilter === 'due' ? 1 : undefined,
      date_from: dateFrom || undefined,
      date_to: dateTo || undefined,
    }),
    [page, search, statusFilter, dateFrom, dateTo, sourceFilter],
  )

  const activeQuery = useInvoicesList(params)
  const trashedQuery = useTrashedInvoices(params, { enabled: isSuperAdmin && view === 'trashed' })
  const query = view === 'active' ? activeQuery : trashedQuery
  const isTrashed = view === 'trashed'

  const deleteInvoice = useDeleteInvoice()
  const restoreInvoice = useRestoreInvoice()
  const exportCsv = useExportInvoicesCsv()

  const invoices = query.data?.data ?? []
  const meta = query.data?.meta

  const runDelete = () => {
    deleteInvoice.mutate(confirmDelete.uuid, {
      onSuccess: () => {
        toast.success('Invoice deleted', `${confirmDelete.invoice_number} moved to trash.`)
        setConfirmDelete(null)
      },
      // e.g. "still has payments on it — void it first".
      onError: (error) => toast.error('Delete failed', error.response?.data?.errors?.invoice?.[0] ?? 'Please try again.'),
    })
  }

  const handleRestore = (invoice) => {
    restoreInvoice.mutate(invoice.uuid, {
      onSuccess: () => toast.success('Invoice restored'),
      onError: () => toast.error('Restore failed'),
    })
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">Invoices</h1>
          <p className="mt-1 text-sm text-gray-500">{selectedBranch ? `Latest POS invoices issued by ${selectedBranch.name}` : 'Invoices from every branch — POS sales and admin-raised'}</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" leadingIcon={Download} onClick={() => exportCsv.mutate(params)} isLoading={exportCsv.isPending}>
            Export CSV
          </Button>
        </div>
      </div>

      {isSuperAdmin && <div className="flex w-fit rounded-lg border border-gray-200 bg-white p-1 text-sm">
        <button type="button" onClick={() => setView('active')} className={`rounded-md px-3 py-1.5 font-medium transition-colors ${view === 'active' ? 'bg-primary text-white' : 'text-gray-600 hover:bg-gray-100'}`}>Active</button>
        <button type="button" onClick={() => setView('trashed')} className={`rounded-md px-3 py-1.5 font-medium transition-colors ${view === 'trashed' ? 'bg-primary text-white' : 'text-gray-600 hover:bg-gray-100'}`}>Trashed</button>
      </div>}

      <Card>
        <Card.Body className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <SearchBar value={searchInput} onChange={setSearchInput} placeholder="Search invoice #…" className="sm:max-w-xs" />
            {!isTrashed && (
              <Select options={STATUS_FILTER_OPTIONS} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="sm:max-w-[10rem]" />
            )}
            <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="h-10 rounded-lg border border-gray-300 px-3 text-sm" aria-label="From date" />
            <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="h-10 rounded-lg border border-gray-300 px-3 text-sm" aria-label="To date" />
          </div>

          {query.isLoading ? (
            <SkeletonTable rows={PER_PAGE} columns={6} />
          ) : invoices.length === 0 ? (
            <EmptyState title={isTrashed ? 'Trash is empty' : 'No invoices found'} description={isTrashed ? undefined : 'Invoices appear here after a POS sale.'} />
          ) : (
            <Table>
              <Table.Head>
                <Table.Row>
                  <Table.HeaderCell>Invoice #</Table.HeaderCell>
                  {showBranchColumn && <Table.HeaderCell>Branch</Table.HeaderCell>}
                  <Table.HeaderCell>Customer</Table.HeaderCell>
                  <Table.HeaderCell>Issue Date</Table.HeaderCell>
                  <Table.HeaderCell>Total</Table.HeaderCell>
                  <Table.HeaderCell>Status</Table.HeaderCell>
                  <Table.HeaderCell className="text-right">Actions</Table.HeaderCell>
                </Table.Row>
              </Table.Head>
              <Table.Body>
                {invoices.map((invoice) => (
                  <Table.Row key={invoice.uuid}>
                    <Table.Cell>
                      <div className="flex items-center gap-1.5 font-medium text-gray-900">
                        {invoice.invoice_number}
                        {invoice.is_overdue && <AlertCircle size={13} className="text-red-500" aria-label="Overdue" />}
                      </div>
                    </Table.Cell>
                    {showBranchColumn && <Table.Cell><BranchBadge branch={invoice.branch} /></Table.Cell>}
                    <Table.Cell>{invoice.customer?.name ?? '—'}</Table.Cell>
                    <Table.Cell>{formatDate(invoice.issue_date)}</Table.Cell>
                    <Table.Cell>{formatCurrencyPrecise(invoice.total)}</Table.Cell>
                    <Table.Cell><Badge variant={STATUS_VARIANT[invoice.payment_status]}>{invoice.payment_status_label}</Badge></Table.Cell>
                    <Table.Cell>
                      <div className="flex justify-end gap-1">
                        {isTrashed ? (
                          <Button size="sm" variant="ghost" leadingIcon={RotateCcw} onClick={() => handleRestore(invoice)} isLoading={restoreInvoice.isPending}>
                            Restore
                          </Button>
                        ) : (
                          <>
                            <button type="button" onClick={() => setDetailsUuid(invoice.uuid)} className="rounded-md p-2 text-gray-500 hover:bg-gray-100 hover:text-gray-700" aria-label={`View ${invoice.invoice_number}`}>
                              <Eye size={16} />
                            </button>
                            {isSuperAdmin && <button type="button" onClick={() => setConfirmDelete(invoice)} className="rounded-md p-2 text-gray-500 hover:bg-red-50 hover:text-red-600" aria-label={`Delete ${invoice.invoice_number}`}>
                              <Trash2 size={16} />
                            </button>}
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

      <InvoiceDetailsDrawer
        isOpen={Boolean(detailsUuid)}
        onClose={() => setDetailsUuid(null)}
        invoiceUuid={detailsUuid}
      />

      <Modal
        isOpen={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        title="Delete invoice?"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setConfirmDelete(null)}>Cancel</Button>
            <Button variant="danger" onClick={runDelete} isLoading={deleteInvoice.isPending}>Delete</Button>
          </div>
        }
      >
        {`"${confirmDelete?.invoice_number}" will be moved to trash. You can restore it later.`}
      </Modal>
    </div>
  )
}
