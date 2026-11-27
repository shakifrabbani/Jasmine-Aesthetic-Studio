import logo from '@/assets/clinic/logo-horizontal-crimson.svg'
import { formatCurrencyPrecise, formatDateTime } from '@/utils/format'

const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])

/** Prints one invoice from a hidden frame, so the panel behind it is untouched. */
export function printInvoice(invoice, clinic) {
  const rows = (invoice.items ?? [])
    .map((i) => `<tr><td>${esc(i.description)}</td><td class="n">${i.quantity}</td><td class="n">${formatCurrencyPrecise(i.unit_price)}</td><td class="n">${formatCurrencyPrecise(i.amount)}</td></tr>`)
    .join('')
  const line = (label, value, strong) => `<tr${strong ? ' class="strong"' : ''}><td colspan="3" class="n">${label}</td><td class="n">${formatCurrencyPrecise(value)}</td></tr>`
  const place = [clinic?.phone, clinic?.email, clinic?.address, clinic?.city].filter(Boolean).map(esc).join('<br>')

  const frame = document.createElement('iframe')
  frame.style.cssText = 'position:fixed;width:0;height:0;border:0'
  document.body.appendChild(frame)
  frame.contentDocument.write(`<!doctype html><html><head><meta charset="utf-8"><title>${esc(invoice.number)}</title><style>
    body{font:13px/1.5 Arial,sans-serif;color:#1c1315;margin:28px} header{display:flex;justify-content:space-between;align-items:center;gap:24px;border-bottom:2px solid #d2ac67;padding-bottom:14px;font-size:12px;text-align:right}
    header img{width:230px} .meta{display:flex;justify-content:space-between;margin:16px 0}
    table{width:100%;border-collapse:collapse} th{text-align:left;font-size:11px;text-transform:uppercase;border-bottom:1px solid #7e0f1b;color:#7e0f1b;padding:6px 4px} td{padding:6px 4px;border-bottom:1px solid #eee}
    .n{text-align:right;white-space:nowrap} .strong td{font-weight:700;font-size:15px} .void{color:#b91c1c;text-align:center;font-weight:700;letter-spacing:.3em;border:2px solid;padding:4px;margin-top:10px} footer{margin-top:22px;padding-top:10px;border-top:1px solid #d2ac67;text-align:center;font-size:12px}
  </style></head><body><header><img src="${logo}" alt="${esc(clinic?.name ?? 'Jasmine Skin Clinic')}"><div>${place}</div></header>
  ${invoice.status === 'void' ? '<div class="void">CANCELLED</div>' : ''}
  <div class="meta"><div><b>${esc(invoice.patient?.name ?? 'Walk-in')}</b><br>${esc(invoice.patient?.mrn ?? '')}</div><div class="n"><b>${esc(invoice.number)}</b><br>${formatDateTime(invoice.issued_at)}</div></div>
  <table><thead><tr><th>Item</th><th class="n">Qty</th><th class="n">Price</th><th class="n">Amount</th></tr></thead><tbody>${rows}
  ${line('Subtotal', invoice.subtotal)}${Number(invoice.discount) > 0 ? line('Discount', -invoice.discount) : ''}${line('Total', invoice.total, true)}${line('Paid', invoice.paid_amount)}${Number(invoice.remaining) > 0 ? line('Due', invoice.remaining, true) : ''}</tbody></table>
  <footer>${esc(clinic?.invoice_footer ?? 'Thank you for visiting.')}</footer></body></html>`)
  frame.contentDocument.close()
  const print = () => {
    frame.contentWindow.focus()
    frame.contentWindow.print()
    setTimeout(() => frame.remove(), 1000)
  }
  const image = frame.contentDocument.querySelector('img')
  if (image.complete) print()
  else image.onload = image.onerror = print
}
