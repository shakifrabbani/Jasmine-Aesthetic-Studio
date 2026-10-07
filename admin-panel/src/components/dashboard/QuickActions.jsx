import { CalendarPlus, Store, Hand, ShieldCheck, RefreshCw } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { Card } from '@/components/ui/Card'
import { useToast } from '@/hooks/useToast'
import { dashboardKeys } from '@/hooks/useDashboard'
import { ROUTES } from '@/constants/routes'
import { cn } from '@/utils/cn'

const ACTIONS = [
  { label: 'New Branch', icon: Store, tone: 'bg-primary-tint text-primary-text', href: ROUTES.BRANCHES },
  { label: 'Branch Admins', icon: ShieldCheck, tone: 'bg-blue-50 text-blue-600', href: ROUTES.BRANCH_ADMINS },
  { label: 'Appointments', icon: CalendarPlus, tone: 'bg-amber-50 text-amber-600', href: ROUTES.APPOINTMENTS },
  { label: 'Service Menu', icon: Hand, tone: 'bg-green-50 text-green-600', href: ROUTES.SERVICES },
]

export function QuickActions() {
  const toast = useToast()
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: dashboardKeys.all })
    toast.success('Dashboard refreshed')
  }

  return (
    <Card className="h-full">
      <Card.Header>
        <Card.Title>Quick Actions</Card.Title>
        <button
          type="button"
          onClick={refresh}
          className="flex items-center gap-1.5 rounded-md px-2 py-1 text-xs text-gray-500 hover:bg-gray-100"
        >
          <RefreshCw size={14} />
          Refresh
        </button>
      </Card.Header>
      <Card.Body>
        <div className="grid grid-cols-2 gap-3">
          {ACTIONS.map((action) => (
            <button
              key={action.label}
              type="button"
              onClick={() => navigate(action.href)}
              className="flex flex-col items-center gap-2 rounded-lg border border-gray-200 p-4 text-center transition-colors hover:border-gray-300 hover:bg-gray-50"
            >
              <span className={cn('rounded-lg p-2', action.tone)}>
                <action.icon size={20} />
              </span>
              <span className="text-sm font-medium text-gray-700">{action.label}</span>
            </button>
          ))}
        </div>
      </Card.Body>
    </Card>
  )
}
