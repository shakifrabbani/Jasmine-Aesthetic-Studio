import { useUrlFilter } from '@/hooks/useUrlFilter'
import { Tabs } from '@/components/ui'
import { FinanceDashboardPage } from './FinanceDashboardPage'
import { PaymentsListPage } from '@/pages/payments/PaymentsListPage'

const TABS = [
  { value: 'dashboard', label: 'Dashboard' },
  { value: 'payments', label: 'Payments' },
]

/**
 * "Finance" nav item — Finance Dashboard and Payments merged into one tab,
 * each page's own component untouched (still owns its heading/data/state),
 * just switched via the tab strip instead of two separate nav items.
 */
export function FinancePage() {
  const [selectedTab, setTab] = useUrlFilter('tab')
  const tab = selectedTab === 'payments' ? 'payments' : 'dashboard'

  return (
    <div className="space-y-6">
      <Tabs tabs={TABS} active={tab} onChange={setTab} />
      {tab === 'dashboard' ? <FinanceDashboardPage /> : <PaymentsListPage />}
    </div>
  )
}
