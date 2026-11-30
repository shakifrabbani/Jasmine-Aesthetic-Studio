import logoMono from '../../assets/brand/jasmine-mark-black.png'
import { formatMoney, formatPhone } from '../../lib/format'
import { METHOD_LABELS } from '../../lib/clinicBill'
import { PoweredBy } from './Receipt'

/**
 * A skin clinic bill on the till's receipt roll. Every figure is the
 * server's invoice (the API prices each line again), never the screen's
 * estimate. Solid black on white, like the studio's receipt, for thermal
 * paper; printed through PrintableReceipt. Nothing medical is printed.
 */
export function ClinicReceipt({ invoice, clinic, currency = 'PKR', tendered }) {
  const items = invoice.items ?? []
  const issued = new Date(invoice.issued_at ?? invoice.created_at)
  const due = Number(invoice.remaining ?? 0)
  const methods = [...new Set((invoice.payments ?? []).filter((p) => Number(p.amount) > 0).map((p) => METHOD_LABELS[p.method] ?? p.method))]
  const cashOnly = methods.length === 1 && methods[0] === METHOD_LABELS.cash
  const change = tendered != null && cashOnly ? Math.max(0, Number(tendered) - Number(invoice.paid_amount)) : null
  const place = [clinic?.address, clinic?.city].filter(Boolean).join(', ')

  return (
    <div className="receipt relative mx-auto w-[340px] rounded-2xl border border-neutral-200 bg-white px-6 py-7 font-mono text-[12.5px] leading-relaxed text-black shadow-soft">
      {invoice.status === 'void' && <p className="mb-3 border-2 border-black py-1 text-center font-sans text-base font-bold tracking-[0.3em]">CANCELLED</p>}
      <div className="text-center">
        <img src={logoMono} alt="" width="652" height="510" className="mx-auto mb-2 h-16 w-auto" />
        <p className="font-sans text-base font-bold uppercase tracking-wide">{clinic?.name || 'Jasmine Skin Clinic'}</p>
        {place && <p className="text-[11px]">{place}</p>}
        {clinic?.phone && <p className="text-[11px]">Tel: {formatPhone(clinic.phone)}</p>}
      </div>

      <Divider />

      <Row label="Invoice" value={invoice.number} bold />
      <Row label="Date" value={issued.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })} />
      <Row label="Time" value={issued.toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit', hour12: true })} />
      <Row label="Patient" value={invoice.patient?.name ?? 'Walk-in'} />
      {invoice.patient?.mrn && <Row label="File no." value={invoice.patient.mrn} />}

      <Divider />

      <div className="space-y-1.5">
        {items.map((item, index) => (
          <div key={`${item.description}-${index}`} className="receipt-line">
            <p className="wrap-break-word font-sans text-[13px] font-semibold">{item.description}</p>
            <div className="flex justify-between gap-3 text-[11.5px]">
              <span>
                {item.quantity} × {formatMoney(item.unit_price, currency)}
              </span>
              <span className="whitespace-nowrap">{formatMoney(item.amount, currency)}</span>
            </div>
          </div>
        ))}
      </div>

      <Divider />

      <Row label="Subtotal" value={formatMoney(invoice.subtotal, currency)} />
      {Number(invoice.discount) > 0 && <Row label="Discount" value={`- ${formatMoney(invoice.discount, currency)}`} />}
      <div className="receipt-line mt-1 flex items-baseline justify-between border-t-2 border-black pt-2">
        <span className="font-sans text-sm font-bold uppercase tracking-wide">Total</span>
        <span className="font-sans text-lg font-bold">{formatMoney(invoice.total, currency)}</span>
      </div>
      <Row label={`Paid${methods.length ? ` (${methods.join(', ')})` : ''}`} value={formatMoney(invoice.paid_amount, currency)} />
      {due > 0 && <Row label="Balance due" value={formatMoney(due, currency)} bold />}
      {change != null && tendered > 0 && (
        <>
          <Row label="Cash received" value={formatMoney(tendered, currency)} />
          <Row label="Change" value={formatMoney(change, currency)} bold />
        </>
      )}

      <Divider />

      <p className="text-center font-sans text-[12px]">{clinic?.invoice_footer || 'Thank you for visiting. We wish you healthy, glowing skin.'}</p>
      <p className="mt-2 text-center text-[10px]">Prices in {currency}. Keep this receipt for any queries.</p>

      <PoweredBy />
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
