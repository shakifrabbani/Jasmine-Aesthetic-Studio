import { useState } from 'react'
import { Input, Tabs } from '@/components/ui'
import { AdjustmentsPanel } from '@/components/payroll/AdjustmentsPanel'
import { AdvancesPanel } from '@/components/payroll/AdvancesPanel'
import { PayrollListPanel } from '@/components/payroll/PayrollListPanel'
import { PayrollReportsPanel } from '@/components/payroll/PayrollReportsPanel'
import { currentMonth } from '@/components/payroll/payrollConstants'

const SECTIONS = [
  { value: 'payroll', label: 'Payroll' },
  { value: 'advances', label: 'Advances' },
  { value: 'adjustments', label: 'Bonuses & deductions' },
  { value: 'reports', label: 'Reports' },
]

/**
 * Staff → Salary & Incentives. One month is in view at a time (payroll and
 * bonuses follow it); advances run across months, and reports pick their own range.
 * Pay terms themselves are set per person, from the staff member's salary profile.
 */
export function SalaryIncentivesTab() {
  const [section, setSection] = useState('payroll')
  const [period, setPeriod] = useState(currentMonth())

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="max-w-full overflow-x-auto [&_button]:whitespace-nowrap">
          <Tabs tabs={SECTIONS} active={section} onChange={setSection} />
        </div>
        {(section === 'payroll' || section === 'adjustments') && (
          <div className="w-48">
            <Input label="Month" type="month" value={period} max={section === 'payroll' ? currentMonth() : undefined} onChange={(e) => e.target.value && setPeriod(e.target.value)} />
          </div>
        )}
      </div>

      {section === 'payroll' && <PayrollListPanel period={period} />}
      {section === 'advances' && <AdvancesPanel />}
      {section === 'adjustments' && <AdjustmentsPanel period={period} />}
      {section === 'reports' && <PayrollReportsPanel initialPeriod={period} />}
    </div>
  )
}
