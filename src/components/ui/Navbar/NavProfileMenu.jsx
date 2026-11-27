import { User, LogIn, UserPlus } from 'lucide-react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { useDisclosure } from '@/hooks/useDisclosure'
import { useClickOutside } from '@/hooks/useClickOutside'
import { Avatar } from '@/components/ui/Avatar'
import { cn } from '@/utils/cn'

function ProfileMenuLink({ item, onNavigate }) {
  const Icon = item.icon
  const className =
    'flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm text-black transition-colors hover:bg-neutral-50 dark:text-white dark:hover:bg-white/5'

  if (item.to) {
    return (
      <Link to={item.to} onClick={onNavigate} className={className}>
        {Icon && <Icon size={16} />}
        {item.label}
      </Link>
    )
  }

  return (
    <button
      type="button"
      onClick={() => {
        item.onClick?.()
        onNavigate()
      }}
      className={className}
    >
      {Icon && <Icon size={16} />}
      {item.label}
    </button>
  )
}

/**
 * Account menu. Pass `user: null` (default) for the logged-out state
 * (Log In / Sign Up); pass a user object once auth exists to show the
 * avatar + `items` (My Bookings, Settings, Log Out, etc.).
 *
 * @param {{name:string, avatarSrc?:string}|null} [user]
 * @param {{label:string, to?:string, onClick?:Function, icon?:import('react').ComponentType}[]} [items]
 * @param {boolean} isTransparent
 */
export function NavProfileMenu({ user = null, items = [], isTransparent }) {
  const { isOpen, toggle, close } = useDisclosure()
  const containerRef = useClickOutside(close)

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={toggle}
        aria-haspopup="true"
        aria-expanded={isOpen}
        aria-label={user ? `${user.name} account menu` : 'Account'}
        className={cn(
          'inline-flex h-9 w-9 items-center justify-center rounded-full transition-colors',
          !user &&
            (isTransparent
              ? 'text-neutral-700 hover:bg-black/5 dark:text-white/90 dark:hover:bg-white/10'
              : 'text-neutral-600 hover:bg-neutral-100 dark:text-white/70 dark:hover:bg-white/10'),
        )}
      >
        {user ? <Avatar name={user.name} src={user.avatarSrc} size="sm" /> : <User size={18} />}
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.16 }}
            className="shadow-soft-lg absolute top-full right-0 z-[200] mt-3 w-56 rounded-lg border border-neutral-100 bg-white p-2 text-black dark:border-white/10 dark:bg-surface-dark dark:text-white"
          >
            {user ? (
              <>
                <div className="px-3 py-2">
                  <p className="text-sm font-medium text-black dark:text-white">{user.name}</p>
                </div>
                <div className="my-1 h-px bg-neutral-100 dark:bg-white/10" />
                {items.map((item) => (
                  <ProfileMenuLink key={item.label} item={item} onNavigate={close} />
                ))}
              </>
            ) : (
              <>
                <ProfileMenuLink
                  item={{ label: 'Log In', to: '#', icon: LogIn }}
                  onNavigate={close}
                />
                <ProfileMenuLink
                  item={{ label: 'Sign Up', to: '#', icon: UserPlus }}
                  onNavigate={close}
                />
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
