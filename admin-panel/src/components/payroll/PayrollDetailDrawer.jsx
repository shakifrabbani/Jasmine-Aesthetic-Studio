import { useState } from 'react'
import { Banknote, CheckCircle2, Printer, RotateCcw, Send, Undo2, Ban, RefreshCw, FileText } from 'lucide-react'
import { Badge, Button, Drawer, EmptyState, Spinner } from '@/components/ui'
import { RecordPaymentModal } from '@/components/payroll/RecordPaymentModal'
import { ReasonModal } from '@/components/payroll/ReasonModal'
import { monthLabel, payrollBadge } from '@/components/payroll/payrollConstants'
import { printPayslip } from '@/components/payroll/payrollPrint'
import { usePayrollAction, usePayrollDetail, useReversePayment, useVoidPayroll } from '@/hooks/usePayroll'
import { useRole } from '@/hooks/useRole'
import { useToast } from '@/hooks/useToast'
import { apiFieldErrors } from '@/utils/apiFieldErrors'
import { formatCurrencyPrecise, formatDate } from '@/utils/format'

function Row({ label, value, strong, tone }) {
  return (
    <div className={`flex justify-between py-1.5 text-sm ${strong ? 'border-t border-gray-200 font-semibold text-gray-900' : 'text-gray-600'}`}>
      <span>{label}</span>
      <span className={tone === 'danger' ? 'text-red-600' : tone === 'success' ? 'text-green-600' : ''}>{value}</span>
    </div>
  )
}

/** The full payslip: lines, payments, and every action the payroll's state allows. */
export function PayrollDetailDrawer({ uuid, onClose }) {
  const toast = useToast()
  const { isSuperAdmin } = useRole()
  const { data: payroll, isLoading } = usePayrollDetail(uuid)
  const action = usePayrollAction()
  const voidPayroll = useVoidPayroll()
  const reversePayment = useReversePayment()

  const [paying, setPaying] = useState(false)
  const [voiding, setVoiding] = useState(false)
  const [reversing, setReversing] = useState(null)
  const [reasonError, setReasonError] = useState(null)

  const run = (name, success) => {
    action.mutate(
      { uuid, action: name },
      {
        onSuccess: () => toast.success(success),
        onError: (error) => {
          const { fields, message } = apiFieldErrors(error)
          toast.error('Could not do that', Object.values(fields)[0] ?? message)
        },
      },
    )
  }

  const confirmVoid = (reason) => {
    setReasonError(null)
    voidPayroll.mutate(
      { uuid, reason },
      {
        onSuccess: () => {
          toast.success('Payroll voided', 'Its commission, bonuses and advance recoveries are available again.')
          setVoiding(false)
        },
        onError: (error) => {
          const { fields, message } = apiFieldErrors(error)
          setReasonError(Object.values(fields)[0] ?? message)
        },
      },
    )
  }

  const confirmReverse = (reason) => {
    setReasonError(null)
    reversePayment.mutate(
      { paymentUuid: reversing.uuid, reason },
      {
        onSuccess: () => {
          toast.success('Payment reversed', 'The balance is owed again and the expense entry was removed.')
          setReversing(null)
        },
        onError: (error) => {
          const { fields, message } = apiFieldErrors(error)
          setReasonError(Object.values(fields)[0] ?? message)
        },
      },
    )
  }

  const badge = payroll ? payrollBadge(payroll) : null
  const status = payroll?.status
  const sales = (item) => item.meta?.sales ?? []

  return (
    <Drawer isOpen={Boolean(uuid)} onClose={onClose} size="lg" title={payroll ? `${payroll.staff?.name} — ${monthLabel(payroll.period)}` : 'Payroll'}>
      {isLoading || !payroll ? (
        <Spinner />
      ) : (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={badge.variant}>{badge.label}</Badge>
            <span className="text-sm text-gray-500">{payroll.salary_type_label}</span>
            <span className="text-sm text-gray-400">· {payroll.staff?.designation}</span>
          </div>

          <div className="flex flex-wrap gap-2">
            {status === 'draft' && (
              <>
                <Button size="sm" variant="outline" leadingIcon={RefreshCw} onClick={() => run('recalculate', 'Payroll recalculated')} isLoading={action.isPending}>
                  Recalculate
                </Button>
                <Button size="sm" variant="outline" leadingIcon={Send} onClick={() => run('submit', 'Sent for approval')}>
                  Send for approval
                </Button>
              </>
            )}
            {status === 'pending_approval' && (
              <Button size="sm" variant="outline" leadingIcon={Undo2} onClick={() => run('return-to-draft', 'Sent back to draft')}>
                Back to draft
              </Button>
            )}
            {isSuperAdmin && (status === 'draft' || status === 'pending_approval') && (
              <Button size="sm" leadingIcon={CheckCircle2} onClick={() => run('approve', 'Payroll approved')} isLoading={action.isPending}>
                Approve
              </Button>
            )}
            {status === 'approved' && payroll.remaining_balance > 0 && (
              <Button size="sm" leadingIcon={Banknote} onClick={() => setPaying(true)}>
                Record payment
              </Button>
            )}
            {isSuperAdmin && status !== 'voided' && (
              <Button size="sm" variant="outline" leadingIcon={Ban} className="text-red-600" onClick={() => { setReasonError(null); setVoiding(true) }}>
                Void
              </Button>
            )}
            <Button size="sm" variant="ghost" leadingIcon={Printer} onClick={() => printPayslip(payroll)}>
              Print
            </Button>
          </div>
          {!isSuperAdmin && (status === 'draft' || status === 'pending_approval') && (
            <p className="-mt-3 text-xs text-gray-500">Only the Super Admin can approve a payroll.</p>
          )}

          {status === 'voided' && (
            <div className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
              Voided {formatDate(payroll.voided_at)} — {payroll.void_reason}
            </div>
          )}

          <section id="payslip">
            <h3 className="mb-2 text-sm font-semibold text-gray-700">Payslip</h3>
            <ul className="divide-y divide-gray-100 rounded-lg border border-gray-200">
              {payroll.items.length === 0 && <li className="px-4 py-3 text-sm text-gray-400">No lines.</li>}
              {payroll.items.map((item, index) => (
                <li key={index} className="px-4 py-2.5">
                  <div className="flex items-start justify-between gap-3 text-sm">
                    <span className="text-gray-700">{item.description}</span>
                    <span className={`shrink-0 font-medium ${item.subtracts ? 'text-red-600' : 'text-gray-900'}`}>
                      {item.subtracts ? '−' : ''}
                      {formatCurrencyPrecise(item.amount)}
                    </span>
                  </div>
                  {sales(item).length > 0 && (
                    <details className="mt-1 text-xs text-gray-500">
                      <summary className="cursor-pointer select-none">Show sales</summary>
                      <ul className="mt-1 space-y-0.5">
                        {sales(item).map((sale, i) => (
                          <li key={i} className="flex justify-between gap-2">
                            <span>
                              {sale.invoice} · {sale.description}
                            </span>
                            <span>{formatCurrencyPrecise(sale.amount)}</span>
                          </li>
                        ))}
                      </ul>
                    </details>
                  )}
                </li>
              ))}
            </ul>

            <div className="mt-3">
              <Row label="Gross pay" value={formatCurrencyPrecise(payroll.gross_amount)} />
              <Row label="Total deductions" value={`${payroll.total_deductions > 0 ? '−' : ''}${formatCurrencyPrecise(payroll.total_deductions)}`} tone={payroll.total_deductions > 0 ? 'danger' : undefined} />
              <Row label="Net payable" value={formatCurrencyPrecise(payroll.net_payable)} strong />
              <Row label="Paid" value={formatCurrencyPrecise(payroll.paid_amount)} tone="success" />
              <Row label="Remaining balance" value={formatCurrencyPrecise(payroll.remaining_balance)} strong />
            </div>
          </section>

          <section className="print:hidden">
            <h3 className="mb-2 text-sm font-semibold text-gray-700">Payments</h3>
            {payroll.payments.length === 0 ? (
              <p className="text-sm text-gray-400">{status === 'approved' ? 'Nothing paid yet.' : 'Payments can be recorded once the payroll is approved.'}</p>
            ) : (
              <ul className="divide-y divide-gray-100 rounded-lg border border-gray-200">
                {payroll.payments.map((payment) => (
                  <li key={payment.uuid} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-sm">
                    <div>
                      <p className={`font-medium ${payment.status === 'reversed' ? 'text-gray-400 line-through' : 'text-gray-900'}`}>{formatCurrencyPrecise(payment.amount)}</p>
                      <p className="text-xs text-gray-500">
                        {formatDate(payment.paid_on)} · {payment.method_label}
                        {payment.reference ? ` · ${payment.reference}` : ''}
                        {payment.created_by ? ` · by ${payment.created_by}` : ''}
                      </p>
                      {payment.status === 'reversed' && <p className="text-xs text-red-600">Reversed: {payment.reverse_reason}</p>}
                    </div>
                    <div className="flex items-center gap-2">
                      {payment.receipt_url && (
                        <a href={payment.receipt_url} target="_blank" rel="noreferrer" className="rounded p-1.5 text-gray-500 hover:bg-gray-100" aria-label="View receipt" title="View receipt">
                          <FileText size={15} />
                        </a>
                      )}
                      {payment.status === 'posted' && isSuperAdmin && (
                        <button type="button" onClick={() => { setReasonError(null); setReversing(payment) }} className="rounded p-1.5 text-gray-500 hover:bg-red-50 hover:text-red-600" aria-label="Reverse payment" title="Reverse payment">
                          <RotateCcw size={15} />
                        </button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <p className="text-xs text-gray-400 print:hidden">
            Generated by {payroll.generated_by ?? '—'}
            {payroll.approved_by ? ` · approved by ${payroll.approved_by} on ${formatDate(payroll.approved_at)}` : ''}
          </p>
        </div>
      )}

      {!payroll && !isLoading && <EmptyState title="Payroll not found" />}

      <RecordPaymentModal isOpen={paying} onClose={() => setPaying(false)} payroll={payroll} />
      <ReasonModal
        isOpen={voiding}
        onClose={() => setVoiding(false)}
        title="Void this payroll?"
        description="It stays on record as voided. Its commission, bonuses and advance recoveries are released so the month can be generated again. If money was paid, reverse those payments first."
        confirmLabel="Void payroll"
        isLoading={voidPayroll.isPending}
        error={reasonError}
        onConfirm={confirmVoid}
      />
      <ReasonModal
        isOpen={Boolean(reversing)}
        onClose={() => setReversing(null)}
        title="Reverse this payment?"
        description={reversing ? `${formatCurrencyPrecise(reversing.amount)} will be owed again and its expense entry removed. The payment stays on record as reversed.` : ''}
        confirmLabel="Reverse payment"
        isLoading={reversePayment.isPending}
        error={reasonError}
        onConfirm={confirmReverse}
      />
    </Drawer>
  )
}
