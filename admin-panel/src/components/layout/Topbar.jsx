import { useState } from 'react'
import { Menu, Store } from 'lucide-react'
import { useDispatch } from 'react-redux'
import { toggleSidebar, toggleMobileSidebar } from '@/features/ui/uiSlice'
import { Breadcrumb } from '@/components/ui/Breadcrumb'
import { SearchBar } from '@/components/ui/SearchBar'
import { NotificationBell } from '@/components/layout/NotificationBell'
import { ProfileMenu } from '@/components/layout/ProfileMenu'
import { BranchSwitcher } from '@/components/layout/BranchSwitcher'
import { WorkspaceTabs } from '@/components/layout/WorkspaceTabs'
import { useRole } from '@/hooks/useRole'

export function Topbar({ breadcrumbItems = [], notifications = [] }) {
  const dispatch = useDispatch()
  const [search, setSearch] = useState('')
  const { isSuperAdmin, ownBranch } = useRole()

  const handleMenuClick = () => {
    dispatch(toggleSidebar())
    dispatch(toggleMobileSidebar())
  }

  return (
    <header className="flex h-18 shrink-0 items-center justify-between gap-2 px-3 sm:gap-4 sm:px-6">
      {/* The menu button never gives way to the tabs on a phone. */}
      <div className="flex shrink-0 items-center gap-3 sm:min-w-0 sm:shrink">
        <button
          type="button"
          onClick={handleMenuClick}
          className="shrink-0 rounded-md p-2 text-primary hover:bg-white"
          aria-label="Toggle sidebar"
        >
          <Menu size={20} />
        </button>
        {breadcrumbItems.length > 0 && <Breadcrumb items={breadcrumbItems} className="hidden sm:flex" />}
      </div>

      <WorkspaceTabs />

      <div className="hidden max-w-sm flex-1 2xl:block">
        <SearchBar value={search} onChange={setSearch} />
      </div>

      <div className="flex shrink-0 items-center gap-0.5 sm:gap-2">
        {/* The owner switches between branches; a Branch Admin is always in their own. */}
        {isSuperAdmin ? (
          <BranchSwitcher />
        ) : (
          ownBranch && (
            <span className="flex h-9 items-center gap-2 rounded-full border border-primary/30 bg-primary-tint px-3 text-sm font-medium text-primary-text">
              <Store size={15} />
              <span className="max-w-[10rem] truncate">{ownBranch.name}</span>
            </span>
          )
        )}
        <NotificationBell notifications={notifications} />
        <ProfileMenu />
      </div>
    </header>
  )
}
