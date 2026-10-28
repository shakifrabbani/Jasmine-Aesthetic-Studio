export const SALARY_TYPE_OPTIONS = [
  { value: 'fixed', label: 'Fixed salary' },
  { value: 'fixed_commission', label: 'Fixed salary + commission' },
  { value: 'commission_only', label: 'Commission only' },
  { value: 'fixed_incentive', label: 'Fixed salary + incentive' },
]

export const COMMISSION_BASIS_OPTIONS = [
  { value: 'services', label: 'All services they perform' },
  { value: 'selected_services', label: 'Selected services only' },
  { value: 'product_sales', label: 'Product sales' },
  { value: 'all_sales', label: 'Services and product sales' },
]

export const PAYMENT_METHOD_OPTIONS = [
  { value: 'cash', label: 'Cash' },
  { value: 'bank_transfer', label: 'Bank transfer' },
  { value: 'jazzcash', label: 'JazzCash' },
  { value: 'easypaisa', label: 'Easypaisa' },
  { value: 'other', label: 'Other' },
]

export const ADJUSTMENT_KIND_OPTIONS = [
  { value: 'earning', label: 'Bonus / extra earning' },
  { value: 'deduction', label: 'Deduction' },
]

export const ADJUSTMENT_CATEGORY_OPTIONS = {
  earning: [
    { value: 'bonus', label: 'Bonus' },
    { value: 'overtime', label: 'Overtime' },
    { value: 'allowance', label: 'Allowance' },
    { value: 'tip_share', label: 'Tip share' },
    { value: 'other', label: 'Other' },
  ],
  deduction: [
    { value: 'absence', label: 'Absence' },
    { value: 'late', label: 'Late arrival' },
    { value: 'penalty', label: 'Penalty' },
    { value: 'tax', label: 'Tax' },
    { value: 'other', label: 'Other' },
  ],
}

export const ADVANCE_STATUS_VARIANT = { active: 'warning', settled: 'success', cancelled: 'default' }

/** The month the salon is in right now, as YYYY-MM (the format the API uses). */
export function currentMonth() {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
}

export function todayISO() {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}

/** "2026-10" → "October 2026". */
export function monthLabel(period) {
  if (!period) return ''
  const [year, month] = period.split('-').map(Number)
  return new Date(year, month - 1, 1).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })
}

/** One badge for the table: where the payroll is, and — once approved — how much of it has been paid. */
export function payrollBadge(payroll) {
  switch (payroll.status) {
    case 'voided':
      return { variant: 'danger', label: 'Voided' }
    case 'draft':
      return { variant: 'default', label: 'Draft' }
    case 'pending_approval':
      return { variant: 'warning', label: 'Pending approval' }
    default:
      if (payroll.payment_status === 'paid') return { variant: 'success', label: 'Paid' }
      if (payroll.payment_status === 'partially_paid') return { variant: 'warning', label: 'Partially paid' }
      return { variant: 'info', label: 'Approved · Unpaid' }
  }
}
