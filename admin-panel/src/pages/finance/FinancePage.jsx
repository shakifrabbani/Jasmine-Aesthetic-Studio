import { useUrlFilter } from '@/hooks/useUrlFilter'
import { Tabs } from '@/components/ui'
import { FinanceDashboardPage } from './FinanceDashboardPage'
import { PaymentsListPage } from '@/pages/payments/PaymentsListPage'
import { CashRegisterPage } from './CashRegisterPage'

const TABS = [
  { value: 'dashboard', label: 'Dashboard' },
  { value: 'payments', label: 'Payments' },
  { value: 'counters', label: 'Counters' },
]
const PAGES = { dashboard: FinanceDashboardPage, payments: PaymentsListPage, counters: CashRegisterPage }

/**
 * "Finance" nav item — Finance Dashboard, Payments and Counters (the tills'
 * Day Open → Counter Close sessions) in one tab, each page's own component
 * untouched (still owns its heading/data/state), just switched via the tab
 * strip instead of separate nav items.
 */
export function FinancePage() {
  const [selectedTab, setTab] = useUrlFilter('tab')
  const tab = PAGES[selectedTab] ? selectedTab : 'dashboard'
  const Page = PAGES[tab]

  return (
    <div className="space-y-6">
      <Tabs tabs={TABS} active={tab} onChange={setTab} />
      <Page />
    </div>
  )
}
