import { NavLink, useLocation } from 'react-router-dom'
import { Flower2, Stethoscope } from 'lucide-react'
import { useRole } from '@/hooks/useRole'
import { CLINIC_HOME } from '@/constants/clinic'
import { cn } from '@/utils/cn'

/** The panel's two businesses, one tab each. Only the owner works in both. */
export function WorkspaceTabs({ className }) {
  const { isSuperAdmin } = useRole()
  const { pathname } = useLocation()
  if (!isSuperAdmin) return null
  const inClinic = pathname.startsWith(CLINIC_HOME)

  const tab = (to, label, Icon, active) => (
    <NavLink
      to={to}
      aria-current={active ? 'page' : undefined}
      className={cn('flex h-9 items-center gap-2 rounded-full px-3 text-sm font-medium whitespace-nowrap transition-colors sm:px-4', active ? 'bg-primary text-white shadow-sm' : 'text-gray-600 hover:text-primary')}
    >
      <Icon size={15} className="shrink-0" />
      <span className="hidden sm:inline">{label}</span>
      <span className="sm:hidden">{label.split(' ')[1]}</span>
    </NavLink>
  )

  return (
    <nav aria-label="Business" className={cn('flex shrink-0 items-center gap-1 rounded-full border border-clinic-line bg-white p-1', className)}>
      {tab('/', 'Aesthetic Studio', Flower2, !inClinic)}
      {tab(CLINIC_HOME, 'Skin Clinic', Stethoscope, inClinic)}
    </nav>
  )
}
