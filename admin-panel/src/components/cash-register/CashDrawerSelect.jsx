import { Select } from '@/components/ui'
import { useCashSessionsList } from '@/hooks/useCashSessions'
import { formatCurrencyPrecise } from '@/utils/format'

/**
 * Which counter's drawer the cash comes out of (a cash refund, a voided
 * cash bill) — so that counter's Counter Close expects it. Optional: left
 * empty, the refund is recorded without touching any counter's figures.
 */
export function CashDrawerSelect({ value, onChange, className }) {
  const { data, isLoading } = useCashSessionsList({ status: 'open', per_page: 50 })
  const sessions = data?.data ?? []
  const options = [
    { value: '', label: isLoading ? 'Loading counters…' : 'Not from a counter drawer' },
    ...sessions.map((s) => ({
      value: s.uuid,
      label: `${s.counter?.name ?? 'Counter'}${s.branch?.name ? ` (${s.branch.name})` : ''} — opened by ${s.opened_by ?? '—'}, ${formatCurrencyPrecise(s.opening_cash)} float`,
    })),
  ]

  return (
    <Select
      label="Pay the cash out of"
      options={options}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      helperText={sessions.length === 0 && !isLoading ? 'No counter is open right now.' : 'Pick the counter whose drawer the cash leaves, so its close balances.'}
      className={className}
    />
  )
}
