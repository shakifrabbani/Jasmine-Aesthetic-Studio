import { formatCurrencyPrecise, formatDate } from '@/utils/format'
import { monthLabel } from '@/components/payroll/payrollConstants'

const esc = (value) =>
  String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')

const STYLE = `
  * { box-sizing: border-box; }
  body { font-family: -apple-system, 'Segoe UI', Roboto, Arial, sans-serif; color: #111827; margin: 24px; font-size: 13px; }
  h1 { font-size: 20px; margin: 0 0 2px; }
  h2 { font-size: 14px; margin: 22px 0 8px; }
  .muted { color: #6b7280; }
  table { width: 100%; border-collapse: collapse; margin-top: 6px; }
  th, td { text-align: left; padding: 6px 8px; border-bottom: 1px solid #e5e7eb; }
  th { background: #f9fafb; font-size: 11px; text-transform: uppercase; letter-spacing: .04em; color: #6b7280; }
  td.n, th.n { text-align: right; white-space: nowrap; }
  tr.total td { font-weight: 700; border-top: 2px solid #111827; border-bottom: 0; }
  .cards { display: flex; flex-wrap: wrap; gap: 10px; margin: 14px 0; }
  .card { border: 1px solid #e5e7eb; border-radius: 8px; padding: 8px 12px; min-width: 150px; }
  .card b { display: block; font-size: 15px; margin-top: 2px; }
  .neg { color: #dc2626; }
  @media print { body { margin: 0; } }
`

/** Opens a clean, print-ready document in a new window and prints it — the app chrome never ends up on paper. */
function printHtml(title, body) {
  const win = window.open('', '_blank', 'width=900,height=700')
  if (!win) {
    window.alert('Allow pop-ups for this site to print.')
    return
  }
  win.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${esc(title)}</title><style>${STYLE}</style></head><body>${body}</body></html>`)
  win.document.close()
  win.focus()
  win.onload = () => {
    win.print()
    win.close()
  }
  // Some browsers have already fired onload by the time we assign it.
  setTimeout(() => {
    if (!win.closed) {
      win.print()
      win.close()
    }
  }, 600)
}

export function printPayslip(payroll) {
  const rows = payroll.items
    .map((item) => `<tr><td>${esc(item.description)}</td><td class="n ${item.subtracts ? 'neg' : ''}">${item.subtracts ? '−' : ''}${esc(formatCurrencyPrecise(item.amount))}</td></tr>`)
    .join('')

  const payments = payroll.payments
    .filter((p) => p.status === 'posted')
    .map((p) => `<tr><td>${esc(formatDate(p.paid_on))}</td><td>${esc(p.method_label)}${p.reference ? ` · ${esc(p.reference)}` : ''}</td><td class="n">${esc(formatCurrencyPrecise(p.amount))}</td></tr>`)
    .join('')

  printHtml(
    `Payslip — ${payroll.staff?.name} — ${payroll.period}`,
    `<h1>Payslip</h1>
     <p class="muted">${esc(payroll.staff?.name)} · ${esc(payroll.staff?.designation ?? '')} · ID ${esc(payroll.staff?.code)}<br>${esc(monthLabel(payroll.period))} · ${esc(payroll.salary_type_label)} · ${esc(payroll.status_label)}</p>
     <table><thead><tr><th>Description</th><th class="n">Amount</th></tr></thead><tbody>${rows}
       <tr class="total"><td>Gross pay</td><td class="n">${esc(formatCurrencyPrecise(payroll.gross_amount))}</td></tr>
       <tr><td>Total deductions</td><td class="n neg">−${esc(formatCurrencyPrecise(payroll.total_deductions))}</td></tr>
       <tr class="total"><td>Net payable</td><td class="n">${esc(formatCurrencyPrecise(payroll.net_payable))}</td></tr>
     </tbody></table>
     <h2>Payments</h2>
     ${payments ? `<table><thead><tr><th>Date</th><th>Method</th><th class="n">Amount</th></tr></thead><tbody>${payments}</tbody></table>` : '<p class="muted">Nothing paid yet.</p>'}
     <p><b>Paid:</b> ${esc(formatCurrencyPrecise(payroll.paid_amount))} &nbsp; <b>Remaining:</b> ${esc(formatCurrencyPrecise(payroll.remaining_balance))}</p>`,
  )
}

export function printReport(report) {
  const s = report.summary
  const cards = [
    ['Total payroll expense (paid)', s.total_payroll_expense],
    ['Net payable', s.net_payable],
    ['Remaining to pay', s.remaining],
    ['Fixed salaries', s.fixed_salary],
    ['Commission', s.commission],
    ['Incentives', s.incentives],
    ['Deductions', s.total_deductions],
    ['Advances outstanding', report.advances.outstanding],
  ]
    .map(([label, value]) => `<div class="card">${esc(label)}<b>${esc(formatCurrencyPrecise(value))}</b></div>`)
    .join('')

  const money = (v) => esc(formatCurrencyPrecise(v))
  const rows = report.rows
    .map(
      (r) => `<tr><td>${esc(r.period)}</td><td>${esc(r.staff_code)}</td><td>${esc(r.staff_name)}</td><td>${esc(r.salary_type)}</td>
        <td class="n">${money(r.base)}</td><td class="n">${money(r.commission)}</td><td class="n">${money(r.incentive)}</td><td class="n">${money(r.other_earnings)}</td>
        <td class="n">${money(r.deductions)}</td><td class="n">${money(r.net)}</td><td class="n">${money(r.paid)}</td><td class="n">${money(r.remaining)}</td><td>${esc(r.payment_status)}</td></tr>`,
    )
    .join('')

  const range = report.filters.from === report.filters.to ? monthLabel(report.filters.from) : `${monthLabel(report.filters.from)} – ${monthLabel(report.filters.to)}`

  printHtml(
    `Payroll report ${report.filters.from}`,
    `<h1>Payroll report</h1><p class="muted">${esc(range)} · ${s.payrolls} payroll${s.payrolls === 1 ? '' : 's'} · ${s.staff_count} staff</p>
     <div class="cards">${cards}</div>
     <table><thead><tr><th>Month</th><th>ID</th><th>Staff</th><th>Type</th><th class="n">Base</th><th class="n">Commission</th><th class="n">Incentive</th><th class="n">Bonus</th><th class="n">Deductions</th><th class="n">Net</th><th class="n">Paid</th><th class="n">Remaining</th><th>Status</th></tr></thead>
     <tbody>${rows}
       <tr class="total"><td colspan="4">Total</td><td class="n">${money(s.fixed_salary)}</td><td class="n">${money(s.commission)}</td><td class="n">${money(s.incentives)}</td><td class="n">${money(s.other_earnings)}</td><td class="n">${money(s.total_deductions)}</td><td class="n">${money(s.net_payable)}</td><td class="n">${money(s.paid)}</td><td class="n">${money(s.remaining)}</td><td></td></tr>
     </tbody></table>`,
  )
}
