import logoMono from '../../assets/brand/logo-mono.svg'
import { formatMoney } from '../../lib/format'

// Decode the logo up front: an auto-printed receipt goes to the printer the
// moment it mounts, before a lazily-loaded image would have painted.
if (typeof Image !== 'undefined') new Image().src = logoMono

const METHOD_LABELS = { cash: 'Cash', card: 'Card', bank_transfer: 'Bank Transfer', online: 'Online' }

/**
 * The printable bill. Every figure comes from the server's invoice (the API
 * computes all totals), never from the screen's estimate — what prints is
 * exactly what was recorded. Sized for an 80mm thermal roll (see the print
 * CSS in styles/globals.css); only this element reaches paper.
 */
export function Receipt({ invoice, branch, salonName, cashierName, currency, tendered }) {
  const items = invoice.items ?? []
  const paid = Number(invoice.paid_amount ?? 0)
  const change = tendered != null && invoice.payment_method === 'cash' ? Math.max(0, Number(tendered) - Number(invoice.total)) : null
  // Always a saved invoice from the server, so created_at is always set.
  const issued = new Date(invoice.created_at)
  const due = Number(invoice.remaining_amount ?? 0)

  return (
    <div className="receipt relative mx-auto w-[340px] rounded-2xl border border-neutral-200 bg-white px-6 py-7 font-mono text-[12.5px] leading-relaxed text-neutral-900 shadow-soft">
      {invoice.is_voided && (
        <p className="mb-3 border-2 border-neutral-900 py-1 text-center font-sans text-base font-bold tracking-[0.3em]">VOID</p>
      )}
      <div className="text-center">
        {/* All-black logo: thermal paper has no pink, and dithered pink prints as a grey smudge. */}
        <img src={logoMono} alt="" className="mx-auto mb-2 h-24 w-24" />
        <p className="font-sans text-lg font-bold tracking-tight">{salonName || "Trending Nail Bar by Layb's"}</p>
        {branch?.name && <p className="font-sans text-sm font-semibold">{branch.name}</p>}
        {branch?.address && <p className="text-[11px]">{[branch.address, branch.city].filter(Boolean).join(', ')}</p>}
        {branch?.phone && <p className="text-[11px]">Tel: {branch.phone}</p>}
      </div>

      <Divider />

      <Row label="Invoice" value={invoice.invoice_number} bold />
      <Row label="Date" value={issued.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })} />
      <Row label="Time" value={issued.toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit', hour12: true })} />
      {cashierName && <Row label="Served by" value={cashierName} />}
      {invoice.customer?.name && <Row label="Customer" value={invoice.customer.name} />}
      {invoice.customer?.phone && invoice.customer.phone !== '0000000000' && <Row label="Phone" value={invoice.customer.phone} />}

      <Divider />

      <div className="space-y-1.5">
        {items.map((item, index) => (
          <div key={`${item.description}-${index}`}>
            <p className="font-sans text-[13px] font-medium">{item.description}</p>
            <div className="flex justify-between text-[11.5px]">
              <span>
                {item.quantity} × {formatMoney(item.unit_price, currency)}
              </span>
              <span>{formatMoney(item.amount ?? item.unit_price * item.quantity, currency)}</span>
            </div>
          </div>
        ))}
      </div>

      <Divider />

      <Row label="Subtotal" value={formatMoney(invoice.subtotal, currency)} />
      {Number(invoice.discount_amount) > 0 && <Row label="Discount" value={`- ${formatMoney(invoice.discount_amount, currency)}`} />}
      {Number(invoice.tax_amount) > 0 && <Row label="Tax" value={formatMoney(invoice.tax_amount, currency)} />}
      <div className="mt-1 flex items-baseline justify-between border-t border-dashed border-neutral-400 pt-2">
        <span className="font-sans text-sm font-bold uppercase tracking-wide">Total</span>
        <span className="font-sans text-lg font-bold">{formatMoney(invoice.total, currency)}</span>
      </div>
      <Row label={`Paid (${METHOD_LABELS[invoice.payment_method] ?? invoice.payment_method ?? '—'})`} value={formatMoney(paid, currency)} />
      {due > 0 && <Row label="Balance due" value={formatMoney(due, currency)} bold />}
      {invoice.is_voided && <Row label="Voided" value={invoice.void_reason ?? ''} />}
      {change != null && tendered > 0 && (
        <>
          <Row label="Cash received" value={formatMoney(tendered, currency)} />
          <Row label="Change" value={formatMoney(change, currency)} bold />
        </>
      )}

      <Divider />

      <p className="text-center font-sans text-[12px]">{branch?.receipt_footer || 'Thank you for visiting! We hope to see you again soon.'}</p>
      <p className="mt-2 text-center text-[10px] text-neutral-500">Prices in {currency}. Keep this receipt for any queries.</p>
    </div>
  )
}

function Row({ label, value, bold = false }) {
  return (
    <div className="flex justify-between gap-3">
      <span className="text-neutral-600">{label}</span>
      <span className={`text-right ${bold ? 'font-bold' : ''}`}>{value}</span>
    </div>
  )
}

function Divider() {
  return <div className="my-3 border-t border-dashed border-neutral-400" />
}
