import logoMono from '../../assets/brand/jasmine-mark-black.png'
import { formatMoney, formatPhone } from '../../lib/format'

// Decode the logo up front: an auto-printed receipt goes to the printer the
// moment it mounts, before a lazily-loaded image would have painted.
if (typeof Image !== 'undefined') new Image().src = logoMono

const METHOD_LABELS = { cash: 'Cash', card: 'Card', bank_transfer: 'Bank Transfer', online: 'Online' }

/**
 * The bill. Every figure comes from the server's invoice (the API computes
 * all totals), never from the screen's estimate — what prints is exactly
 * what was recorded, including who served the client (the name saved on
 * the bill, so a reprint names the same person). Solid black on white
 * throughout, for thermal paper: no greys, tints or faint text. Printed
 * through PrintableReceipt (see the print CSS in styles/globals.css).
 *
 * The one exception: a sale taken while the till was offline prints from
 * the bill as the till charged it (lib/register.js provisionalInvoice),
 * marked provisional — the server gives it its bill number when it syncs.
 */
export function Receipt({ invoice, branch, salonName, currency, tendered }) {
  const items = invoice.items ?? []
  const paid = Number(invoice.paid_amount ?? 0)
  const change = tendered != null && invoice.payment_method === 'cash' ? Math.max(0, Number(tendered) - Number(invoice.total)) : null
  // A saved invoice (or an offline sale's recorded time), so created_at is always set.
  const issued = new Date(invoice.created_at)
  const due = Number(invoice.remaining_amount ?? 0)
  const discountLabel = invoice.coupon?.code ? `Coupon ${invoice.coupon.code}` : 'Discount'

  return (
    <div className="receipt relative mx-auto w-[340px] rounded-2xl border border-neutral-200 bg-white px-6 py-7 font-mono text-[12.5px] leading-relaxed text-black shadow-soft">
      {invoice.is_voided && <p className="mb-3 border-2 border-black py-1 text-center font-sans text-base font-bold tracking-[0.3em]">VOID</p>}
      {invoice.provisional && (
        <p className="receipt-line mb-3 border-2 border-black px-2 py-1 text-center font-sans text-[11px] font-bold leading-snug">
          OFFLINE RECEIPT — PROVISIONAL
          <span className="block font-normal">The bill number is issued when the till syncs.</span>
        </p>
      )}
      <div className="text-center">
        {/* All-black mark: thermal paper has no burgundy, and dithered colour prints as a grey smudge.
            Sized by height only, so the official mark keeps its proportions. */}
        <img src={logoMono} alt="" width="652" height="510" className="mx-auto mb-2 h-16 w-auto" />
        <p className="font-sans text-base font-bold uppercase tracking-wide">{salonName || 'Jasmine Aesthetic Studio'}</p>
        {branch?.name && <p className="font-sans text-sm font-semibold">{branch.name}</p>}
        {branch?.address && <p className="text-[11px]">{[branch.address, branch.city].filter(Boolean).join(', ')}</p>}
        {branch?.phone && <p className="text-[11px]">Tel: {formatPhone(branch.phone)}</p>}
      </div>

      <Divider />

      <Row label="Invoice" value={invoice.invoice_number} bold />
      <Row label="Date" value={issued.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })} />
      <Row label="Time" value={issued.toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit', hour12: true })} />
      {invoice.customer?.name && <Row label="Customer" value={invoice.customer.name} />}
      {invoice.customer?.phone && invoice.customer.phone !== '0000000000' && <Row label="Phone" value={formatPhone(invoice.customer.phone)} />}
      {invoice.served_by?.name && <Row label="Served by" value={invoice.served_by.name} />}

      <Divider />

      <div className="space-y-1.5">
        {items.map((item, index) => (
          <div key={`${item.description}-${index}`} className="receipt-line">
            <p className="wrap-break-word font-sans text-[13px] font-semibold">{item.description}</p>
            <div className="flex justify-between gap-3 text-[11.5px]">
              <span>
                {item.quantity} × {formatMoney(item.unit_price, currency)}
              </span>
              <span className="whitespace-nowrap">{formatMoney(item.amount ?? item.unit_price * item.quantity, currency)}</span>
            </div>
          </div>
        ))}
      </div>

      <Divider />

      <Row label="Subtotal" value={formatMoney(invoice.subtotal, currency)} />
      {Number(invoice.discount_amount) > 0 && <Row label={discountLabel} value={`- ${formatMoney(invoice.discount_amount, currency)}`} />}
      {Number(invoice.tax_amount) > 0 && <Row label="Tax" value={formatMoney(invoice.tax_amount, currency)} />}
      <div className="receipt-line mt-1 flex items-baseline justify-between border-t-2 border-black pt-2">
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
      <p className="mt-2 text-center text-[10px]">Prices in {currency}. Keep this receipt for any queries.</p>

      <PoweredBy />
    </div>
  )
}

/**
 * The software credit every bill ends with — after everything else on it,
 * never split across pages: a small "Powered by" in the left corner, the
 * ROBONEX name centred under it.
 */
export function PoweredBy() {
  return (
    <div className="receipt-line mt-4 border-t border-black pt-2 font-sans leading-snug">
      <p className="text-left text-[11px]">Powered by</p>
      <p className="text-center text-[13.5px] font-extrabold tracking-wide">ROBONEX</p>
      <p className="text-center text-[11px]">Phone: +92301-4965-717</p>
    </div>
  )
}

function Row({ label, value, bold = false }) {
  return (
    <div className="receipt-line flex justify-between gap-3">
      <span className="shrink-0">{label}</span>
      <span className={`min-w-0 wrap-break-word text-right ${bold ? 'font-bold' : ''}`}>{value}</span>
    </div>
  )
}

function Divider() {
  return <div className="my-3 border-t border-dashed border-black" />
}
