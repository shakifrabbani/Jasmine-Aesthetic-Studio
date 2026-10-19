import { useState } from 'react'
import { Send, Printer, Download, DollarSign, RotateCcw, Pencil, Ban } from 'lucide-react'
import { Drawer } from '@/components/ui/Drawer'
import { Button, Badge, Input, Select, Spinner } from '@/components/ui'
import { useInvoiceDetail, useSendInvoice, useDownloadInvoicePdf, usePrintInvoicePdf, useVoidInvoice } from '@/hooks/useInvoices'
import { useRecordPayment, useRefundPayment } from '@/hooks/usePayments'
import { useToast } from '@/hooks/useToast'
import { formatCurrencyPrecise, formatDate } from '@/utils/format'
import { CashDrawerSelect } from '@/components/cash-register/CashDrawerSelect'

const STATUS_VARIANT = { unpaid: 'warning', partially_paid: 'info', paid: 'success', refunded: 'default', cancelled: 'danger' }
const METHOD_OPTIONS = [
  { value: 'cash', label: 'Cash' },
  { value: 'card', label: 'Card' },
  { value: 'bank_transfer', label: 'Bank Transfer' },
  { value: 'online', label: 'Online Payment' },
]

function RecordPaymentForm({ invoice }) {
  const [amount, setAmount] = useState('')
  const [method, setMethod] = useState('cash')
  const [reference, setReference] = useState('')
  const recordPayment = useRecordPayment()
  const toast = useToast()

  const submit = () => {
    recordPayment.mutate(
      { invoice_uuid: invoice.uuid, amount: Number(amount), method, reference: reference || undefined },
      {
        onSuccess: () => {
          toast.success('Payment recorded')
          setAmount('')
          setReference('')
        },
        onError: (error) => toast.error('Payment failed', error.response?.data?.errors?.amount?.[0] ?? 'Please try again.'),
      },
    )
  }

  if (invoice.remaining_amount <= 0) return null

  return (
    <div className="rounded-lg border border-gray-200 p-3">
      <p className="mb-2 text-xs font-medium text-gray-500">Record a payment — remaining {formatCurrencyPrecise(invoice.remaining_amount)}</p>
      <div className="grid grid-cols-3 gap-2">
        <Input type="number" step="0.01" min="0.01" placeholder="Amount" value={amount} onChange={(e) => setAmount(e.target.value)} />
        <Select options={METHOD_OPTIONS} value={method} onChange={(e) => setMethod(e.target.value)} />
        <Input placeholder="Reference (optional)" value={reference} onChange={(e) => setReference(e.target.value)} />
      </div>
      <Button size="sm" className="mt-2" leadingIcon={DollarSign} onClick={submit} isLoading={recordPayment.isPending} disabled={!amount}>
        Record payment
      </Button>
    </div>
  )
}

/** Void with a written reason — the same action every branch has at its till. */
function VoidInvoiceForm({ invoice }) {
  const [isOpen, setIsOpen] = useState(false)
  const [reason, setReason] = useState('')
  const [drawer, setDrawer] = useState('')
  const voidInvoice = useVoidInvoice()
  const toast = useToast()
  const paidInCash = (invoice.payments ?? []).some((p) => p.method === 'cash' && p.status !== 'refunded')

  const submit = () => {
    voidInvoice.mutate(
      { uuid: invoice.uuid, reason: reason.trim(), cashSessionUuid: paidInCash ? drawer : undefined },
      {
        onSuccess: () => {
          toast.success(`Invoice ${invoice.invoice_number} voided`)
          setIsOpen(false)
          setReason('')
        },
        onError: (error) => toast.error('Could not void', error.response?.data?.errors?.reason?.[0] ?? error.response?.data?.message ?? 'Please try again.'),
      },
    )
  }

  if (!isOpen) {
    return (
      <Button size="sm" variant="outline" leadingIcon={Ban} className="text-red-600" onClick={() => setIsOpen(true)}>
        Void
      </Button>
    )
  }

  return (
    <div className="w-full rounded-lg border border-red-200 bg-red-50 p-3">
      <p className="text-sm font-medium text-red-700">Void {invoice.invoice_number}?</p>
      <p className="mt-1 text-xs text-red-700/80">Its payments are refunded and its appointments cancelled. The bill stays on record.</p>
      <Input className="mt-2" placeholder="Reason (required)" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} />
      {paidInCash && <CashDrawerSelect className="mt-2" value={drawer} onChange={setDrawer} />}
      <div className="mt-2 flex justify-end gap-2">
        <Button size="sm" variant="outline" onClick={() => setIsOpen(false)}>Keep</Button>
        <Button size="sm" variant="danger" leadingIcon={Ban} onClick={submit} isLoading={voidInvoice.isPending} disabled={reason.trim().length < 3}>
          Void bill
        </Button>
      </div>
    </div>
  )
}

function PaymentsList({ payments, canRefund = true }) {
  const refundPayment = useRefundPayment()
  const toast = useToast()
  // A cash refund asks which counter's drawer the cash leaves.
  const [cashRefund, setCashRefund] = useState(null)
  const [drawer, setDrawer] = useState('')

  if (!payments?.length) return <p className="text-sm text-gray-400">No payments recorded yet.</p>

  const refund = (uuid, cashSessionUuid) => {
    refundPayment.mutate(
      { uuid, cashSessionUuid: cashSessionUuid || undefined },
      {
        onSuccess: () => {
          toast.success('Payment refunded')
          setCashRefund(null)
          setDrawer('')
        },
        onError: (error) => toast.error('Refund failed', error.response?.data?.errors ? Object.values(error.response.data.errors)[0]?.[0] : undefined),
      },
    )
  }

  return (
    <ul className="space-y-2">
      {payments.map((p) => (
        <li key={p.uuid} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-gray-100 p-2.5 text-sm">
          <div>
            <p className="font-medium text-gray-800">{formatCurrencyPrecise(p.amount)} — {p.method_label}</p>
            <p className="text-xs text-gray-400">{formatDate(p.paid_at)}{p.reference ? ` · ${p.reference}` : ''}</p>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant={p.status === 'refunded' ? 'default' : 'success'}>{p.status}</Badge>
            {canRefund && p.status !== 'refunded' && (
              <button
                type="button"
                onClick={() => (p.method === 'cash' ? setCashRefund(p) : refund(p.uuid))}
                className="rounded p-1 text-gray-400 hover:bg-red-50 hover:text-red-600"
                aria-label="Refund payment"
                title="Refund"
              >
                <RotateCcw size={14} />
              </button>
            )}
          </div>
          {cashRefund?.uuid === p.uuid && (
            <div className="mt-2 w-full space-y-2 rounded-lg border border-red-200 bg-red-50 p-2.5">
              <CashDrawerSelect value={drawer} onChange={setDrawer} />
              <div className="flex justify-end gap-2">
                <Button size="sm" variant="outline" onClick={() => setCashRefund(null)}>Keep</Button>
                <Button size="sm" variant="danger" onClick={() => refund(p.uuid, drawer)} isLoading={refundPayment.isPending}>
                  Refund {formatCurrencyPrecise(p.amount)}
                </Button>
              </div>
            </div>
          )}
        </li>
      ))}
    </ul>
  )
}

export function InvoiceDetailsDrawer({ isOpen, onClose, invoiceUuid, onEdit }) {
  const { data: invoice, isLoading } = useInvoiceDetail(invoiceUuid, isOpen)
  const sendInvoice = useSendInvoice()
  const downloadPdf = useDownloadInvoicePdf()
  const printPdf = usePrintInvoicePdf()
  const toast = useToast()

  const doSend = () => {
    sendInvoice.mutate(invoiceUuid, {
      onSuccess: () => toast.success('Invoice sent'),
      onError: () => toast.error('Failed to send invoice'),
    })
  }

  return (
    <Drawer isOpen={isOpen} onClose={onClose} title={invoice ? invoice.invoice_number : 'Invoice'} size="lg">
      {isLoading || !invoice ? (
        <div className="flex justify-center py-10"><Spinner /></div>
      ) : (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={STATUS_VARIANT[invoice.payment_status]}>{invoice.payment_status_label}</Badge>
            {invoice.is_overdue && <Badge variant="danger">Overdue</Badge>}
            {invoice.sent_at && <span className="text-xs text-gray-400">Sent {formatDate(invoice.sent_at)}</span>}
          </div>

          {invoice.is_voided && (
            <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              <p className="font-semibold">Voided{invoice.voided_by ? ` by ${invoice.voided_by}` : ''} · {formatDate(invoice.voided_at)}</p>
              <p className="mt-1 text-red-700/90">“{invoice.void_reason}”</p>
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            {onEdit && !invoice.is_voided && <Button size="sm" variant="outline" leadingIcon={Pencil} onClick={() => onEdit(invoice)}>Edit</Button>}
            <Button size="sm" variant="outline" leadingIcon={Send} onClick={doSend} isLoading={sendInvoice.isPending}>Send</Button>
            <Button size="sm" variant="outline" leadingIcon={Printer} onClick={() => printPdf.mutate(invoiceUuid)} isLoading={printPdf.isPending}>Print</Button>
            <Button size="sm" variant="outline" leadingIcon={Download} onClick={() => downloadPdf.mutate({ uuid: invoiceUuid, invoiceNumber: invoice.invoice_number })} isLoading={downloadPdf.isPending}>
              PDF
            </Button>
            {!invoice.is_voided && <VoidInvoiceForm key={invoice.uuid} invoice={invoice} />}
          </div>

          <div>
            <p className="text-sm text-gray-500">Customer</p>
            <p className="font-medium text-gray-900">{invoice.customer?.name}</p>
            <p className="text-xs text-gray-400">{invoice.customer?.phone}{invoice.customer?.email ? ` · ${invoice.customer.email}` : ''}</p>
          </div>

          {invoice.served_by?.name && (
            <div>
              <p className="text-sm text-gray-500">Served by</p>
              <p className="font-medium text-gray-900">{invoice.served_by.name}</p>
            </div>
          )}

          <div>
            <h3 className="mb-2 text-sm font-semibold text-gray-700">Items</h3>
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs uppercase text-gray-400">
                  <th className="pb-1">Description</th>
                  <th className="pb-1 text-right">Qty</th>
                  <th className="pb-1 text-right">Price</th>
                  <th className="pb-1 text-right">Amount</th>
                </tr>
              </thead>
              <tbody>
                {invoice.items?.map((item, i) => (
                  <tr key={i} className="border-t border-gray-100">
                    <td className="py-1.5">
                      {item.description}
                      {item.list_price != null && item.list_price !== item.unit_price && (
                        <span className="block text-xs text-amber-700">Priced at the till · menu {formatCurrencyPrecise(item.list_price)}</span>
                      )}
                    </td>
                    <td className="py-1.5 text-right">{item.quantity}</td>
                    <td className="py-1.5 text-right">{formatCurrencyPrecise(item.unit_price)}</td>
                    <td className="py-1.5 text-right">{formatCurrencyPrecise(item.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="rounded-lg bg-gray-50 p-3 text-sm">
            <div className="flex justify-between text-gray-600"><span>Subtotal</span><span>{formatCurrencyPrecise(invoice.subtotal)}</span></div>
            <div className="flex justify-between text-gray-600"><span>{invoice.coupon ? `Coupon ${invoice.coupon.code}` : 'Discount'}</span><span>-{formatCurrencyPrecise(invoice.discount_amount)}</span></div>
            <div className="flex justify-between text-gray-600"><span>Tax</span><span>{formatCurrencyPrecise(invoice.tax_amount)}</span></div>
            <div className="flex justify-between border-t border-gray-200 pt-1 font-semibold text-gray-900"><span>Total</span><span>{formatCurrencyPrecise(invoice.total)}</span></div>
            <div className="flex justify-between text-gray-600"><span>Paid</span><span>{formatCurrencyPrecise(invoice.paid_amount)}</span></div>
            <div className="flex justify-between font-medium text-gray-900"><span>Remaining</span><span>{formatCurrencyPrecise(invoice.remaining_amount)}</span></div>
          </div>

          <div className="border-t border-gray-100 pt-4">
            <h3 className="mb-2 text-sm font-semibold text-gray-700">Payments</h3>
            {!invoice.is_voided && <RecordPaymentForm invoice={invoice} />}
            <div className="mt-3">
              <PaymentsList payments={invoice.payments} canRefund={!invoice.is_voided} />
            </div>
          </div>

          {invoice.notes && (
            <div className="border-t border-gray-100 pt-4">
              <h3 className="mb-1 text-sm font-semibold text-gray-700">Notes</h3>
              <p className="text-sm text-gray-600">{invoice.notes}</p>
            </div>
          )}
        </div>
      )}
    </Drawer>
  )
}
