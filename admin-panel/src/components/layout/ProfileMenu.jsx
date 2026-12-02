import { Link } from 'react-router-dom'
import { User, KeyRound, LogOut, ChevronDown } from 'lucide-react'
import { Dropdown } from '@/components/ui/Dropdown'
import { useAuth, useLogout } from '@/hooks/useAuth'
import { ROUTES } from '@/constants/routes'
import { useAccountBase } from '@/hooks/useAccountBase'

function initialsOf(name) {
  // Letters only — "Owner (Super Admin)" → "OS", not "O(".
  return name
    .split(' ')
    .map((part) => part.replace(/[^\p{L}]/gu, ''))
    .filter(Boolean)
    .map((part) => part[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()
}

export function ProfileMenu() {
  const { user } = useAuth()
  const logout = useLogout()
  const base = useAccountBase()

  const name = user?.name ?? 'Admin'
  const email = user?.email ?? ''

  return (
    <Dropdown
      align="right"
      trigger={({ toggle }) => (
        <button
          type="button"
          onClick={toggle}
          aria-label={`Account menu: ${name}`}
          aria-haspopup="menu"
          className="flex items-center gap-2 rounded-md p-1.5 hover:bg-gray-100"
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-semibold text-white">
            {initialsOf(name)}
          </span>
          <span className="hidden text-sm font-medium text-gray-700 sm:block">{name}</span>
          <ChevronDown size={14} className="hidden text-gray-400 sm:block" />
        </button>
      )}
    >
      {({ close }) => (
        <div className="py-1">
          <div className="border-b border-gray-100 px-4 py-3">
            <p className="text-sm font-medium text-gray-900">{name}</p>
            {email && <p className="truncate text-xs text-gray-500">{email}</p>}
          </div>
          <Link
            to={base + ROUTES.PROFILE}
            onClick={close}
            className="flex w-full items-center gap-2 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
          >
            <User size={16} />
            Profile
          </Link>
          <Link
            to={base + ROUTES.CHANGE_PASSWORD}
            onClick={close}
            className="flex w-full items-center gap-2 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
          >
            <KeyRound size={16} />
            Change password
          </Link>
          <button
            type="button"
            onClick={() => logout.mutate()}
            disabled={logout.isPending}
            className="flex w-full items-center gap-2 border-t border-gray-100 px-4 py-2 text-sm text-red-600 hover:bg-red-50 disabled:opacity-60"
          >
            <LogOut size={16} />
            {logout.isPending ? 'Signing out…' : 'Log out'}
          </button>
        </div>
      )}
    </Dropdown>
  )
}
