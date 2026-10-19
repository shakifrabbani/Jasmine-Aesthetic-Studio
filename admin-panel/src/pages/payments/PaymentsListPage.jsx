import { useUrlFilter } from '@/hooks/useUrlFilter'
import { useEffect, useMemo, useState } from 'react'
import { RotateCcw } from 'lucide-react'
import { Card, Table, Badge, Select, Pagination, SkeletonTable, EmptyState, Modal, Button } from '@/components/ui'
import { usePaymentsList, useRefundPayment } from '@/hooks/usePayments'
import { useToast } from '@/hooks/useToast'
import { formatCurrencyPrecise, formatDate } from '@/utils/format'
import { useBranchFocus } from '@/hooks/useBranches'
import { BranchBadge } from '@/components/branches/BranchBadge'
import { CashDrawerSelect } from '@/components/cash-register/CashDrawerSelect'

const PER_PAGE = 15
const METHOD_OPTIONS = [
  { value: '', label: 'All methods' },
  { value: 'cash', label: 'Cash' },
  { value: 'card', label: 'Card' },
  { value: 'bank_transfer', label: 'Bank Transfer' },
  { value: 'online', label: 'Online Payment' },
]
const STATUS_OPTIONS = [
  { value: '', label: 'All statuses' },
  { value: 'completed', label: 'Completed' },
  { value: 'refunded', label: 'Refunded' },
]

export function PaymentsListPage() {
  const [page, setPage] = useState(1)
  const [methodFilter, setMethodFilter] = useUrlFilter('method')
  const [statusFilter, setStatusFilter] = useUrlFilter('status')
  const [dateFrom, setDateFrom] = useUrlFilter('date_from')
  const [dateTo, setDateTo] = useUrlFilter('date_to')
  const [confirmRefund, setConfirmRefund] = useState(null)
  const [drawer, setDrawer] = useState('')

  const toast = useToast()
  const { showBranchColumn } = useBranchFocus()

  useEffect(() => setPage(1), [methodFilter, statusFilter, dateFrom, dateTo])

  const params = useMemo(
    () => ({ page, per_page: PER_PAGE, 'filter[method]': methodFilter || undefined, 'filter[status]': statusFilter || undefined, date_from: dateFrom || undefined, date_to: dateTo || undefined }),
    [page, methodFilter, statusFilter, dateFrom, dateTo],
  )

  const query = usePaymentsList(params)
  const refundPayment = useRefundPayment()

  const payments = query.data?.data ?? []
  const meta = query.data?.meta

  const runRefund = () => {
    refundPayment.mutate(
      { uuid: confirmRefund.uuid, cashSessionUuid: confirmRefund.method === 'cash' ? drawer || undefined : undefined },
      {
        onSuccess: () => {
          toast.success('Payment refunded')
          setConfirmRefund(null)
          setDrawer('')
        },
        onError: () => toast.error('Refund failed'),
      },
    )
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold text-gray-900">Payments</h1>
        <p className="mt-1 text-sm text-gray-500">Every payment recorded against an invoice</p>
      </div>

      <Card>
        <Card.Body className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <Select options={METHOD_OPTIONS} value={methodFilter} onChange={(e) => setMethodFilter(e.target.value)} className="sm:max-w-[10rem]" />
            <Select options={STATUS_OPTIONS} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="sm:max-w-[10rem]" />
            <input type="date" aria-label="From date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="h-10 rounded-lg border border-gray-300 px-3 text-sm" />
            <input type="date" aria-label="To date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="h-10 rounded-lg border border-gray-300 px-3 text-sm" />
          </div>

          {query.isLoading ? (
            <SkeletonTable rows={PER_PAGE} columns={6} />
          ) : payments.length === 0 ? (
            <EmptyState title="No payments found" />
          ) : (
            <Table>
              <Table.Head>
                <Table.Row>
                  <Table.HeaderCell>Invoice #</Table.HeaderCell>
                  {showBranchColumn && <Table.HeaderCell>Branch</Table.HeaderCell>}
                  <Table.HeaderCell>Customer</Table.HeaderCell>
                  <Table.HeaderCell>Amount</Table.HeaderCell>
                  <Table.HeaderCell>Method</Table.HeaderCell>
                  <Table.HeaderCell>Date</Table.HeaderCell>
                  <Table.HeaderCell>Status</Table.HeaderCell>
                  <Table.HeaderCell className="text-right">Actions</Table.HeaderCell>
                </Table.Row>
              </Table.Head>
              <Table.Body>
                {payments.map((payment) => (
                  <Table.Row key={payment.uuid}>
                    <Table.Cell>{payment.invoice?.invoice_number ?? '—'}</Table.Cell>
                    {showBranchColumn && <Table.Cell><BranchBadge branch={payment.branch} /></Table.Cell>}
                    <Table.Cell>{payment.customer?.name ?? '—'}</Table.Cell>
                    <Table.Cell>{formatCurrencyPrecise(payment.amount)}</Table.Cell>
                    <Table.Cell>{payment.method_label}</Table.Cell>
                    <Table.Cell>{formatDate(payment.paid_at)}</Table.Cell>
                    <Table.Cell>
                      <Badge variant={payment.status === 'refunded' ? 'default' : 'success'}>{payment.status}</Badge>
                    </Table.Cell>
                    <Table.Cell>
                      <div className="flex justify-end">
                        {payment.status !== 'refunded' && (
                          <button
                            type="button"
                            onClick={() => setConfirmRefund(payment)}
                            className="rounded-md p-2 text-gray-500 hover:bg-red-50 hover:text-red-600"
                            aria-label="Refund payment"
                            title="Refund"
                          >
                            <RotateCcw size={16} />
                          </button>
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

      <Modal
        isOpen={Boolean(confirmRefund)}
        onClose={() => setConfirmRefund(null)}
        title="Refund payment?"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setConfirmRefund(null)}>Cancel</Button>
            <Button variant="danger" onClick={runRefund} isLoading={refundPayment.isPending}>Refund</Button>
          </div>
        }
      >
        {confirmRefund && (
          <div className="space-y-4">
            <p>{`Refund ${formatCurrencyPrecise(confirmRefund.amount)} from invoice ${confirmRefund.invoice?.invoice_number}?`}</p>
            {confirmRefund.method === 'cash' && <CashDrawerSelect value={drawer} onChange={setDrawer} />}
          </div>
        )}
      </Modal>
    </div>
  )
}
