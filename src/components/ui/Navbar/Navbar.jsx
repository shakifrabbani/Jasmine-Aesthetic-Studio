import { Menu, X } from 'lucide-react'
import { NavLink } from 'react-router-dom'
import { AnimatePresence } from 'framer-motion'
import { useScrollTrigger } from '@/hooks/useScrollTrigger'
import { useDisclosure } from '@/hooks/useDisclosure'
import { ThemeToggle } from '@/components/ui/ThemeToggle'
import { NavMegaMenu } from './NavMegaMenu'
import { NavSearch } from './NavSearch'
import { NavProfileMenu } from './NavProfileMenu'
import { NavMobileMenu } from './NavMobileMenu'
import { cn } from '@/utils/cn'

/**
 * Sticky site navbar with three responsive tiers:
 *  - <md (mobile):   brand + hamburger only; search/profile/theme/CTA live in the slide-down panel
 *  - md–lg (tablet):  brand + search/theme/profile/CTA icons inline + hamburger (for links/mega menu)
 *  - >=lg (desktop):  fully inline nav, including hover mega menus
 *
 * @param {import('react').ReactNode} brand
 * @param {{to?:string, label:string, megaMenu?:object}[]} links plain `{to,label}` or `{label, megaMenu:{columns,promo}}`
 * @param {import('react').ReactNode} [actions] e.g. the "Book Appointment" button
 * @param {boolean} [onBrand] a brand-coloured band (the parent gives the colour) in both themes; its contents take their dark-surface styles
 * @param {boolean} [transparentOnTop] start transparent over the home hero, solidify on scroll — only use on pages with a full-bleed hero (white in light mode, berry in dark)
 * @param {{data:{id:string,label:string,to:string}[], placeholder?:string}} [search]
 * @param {{user:object|null, items:object[]}} [profile]
 */
export function Navbar({
  brand,
  links = [],
  actions,
  onBrand = false,
  transparentOnTop = false,
  search,
  profile,
  className,
}) {
  const isScrolled = useScrollTrigger(24)
  const { isOpen: isMenuOpen, toggle: toggleMenu, close: closeMenu } = useDisclosure()

  const isTransparent = !onBrand && transparentOnTop && !isScrolled && !isMenuOpen

  return (
    <header
      // On a brand band everything inside takes its dark-surface styles.
      data-theme={onBrand ? 'dark' : undefined}
      data-on-dark={onBrand ? '' : undefined}
      className={cn(
        'sticky top-0 z-[100] transition-colors duration-300',
        onBrand
          ? 'text-white'
          : isTransparent
            ? 'bg-transparent text-black dark:text-white'
            : 'border-b border-neutral-100 bg-white/90 text-black backdrop-blur dark:border-white/10 dark:bg-neutral-950/90 dark:text-white',
        className,
      )}
    >
      <div className="mx-auto flex max-w-[1280px] items-center justify-between gap-4 px-6 py-2 xl:gap-6 xl:px-20">
        <div
          className={cn(
            'text-lg font-semibold tracking-wide',
            isTransparent && 'text-black dark:text-white',
          )}
        >
          {brand}
        </div>

        <nav className="hidden items-center gap-4 lg:flex xl:gap-8">
          {links.map((link) =>
            link.megaMenu ? (
              <NavMegaMenu
                key={link.label}
                label={link.label}
                isTransparent={isTransparent}
                {...link.megaMenu}
              />
            ) : (
              <NavLink
                key={link.to}
                to={link.to}
                end
                className={({ isActive }) =>
                  cn(
                    'text-sm font-medium transition-colors',
                    isTransparent
                      ? 'hover:text-primary dark:hover:text-primary-light text-neutral-700 dark:text-white/90'
                      : 'hover:text-primary-text dark:hover:text-primary-light text-neutral-600 dark:text-white/70',
                    isActive && !isTransparent && 'text-black dark:text-white',
                    isActive &&
                      onBrand &&
                      'dark:text-primary-light underline decoration-1 underline-offset-8',
                  )
                }
              >
                {link.label}
              </NavLink>
            ),
          )}
        </nav>

        <div className="hidden shrink-0 items-center gap-3 whitespace-nowrap md:flex">
          {search && <NavSearch {...search} isTransparent={isTransparent} />}
          <ThemeToggle isTransparent={isTransparent} />
          {profile && <NavProfileMenu {...profile} isTransparent={isTransparent} />}
          {actions}
        </div>

        <button
          type="button"
          onClick={toggleMenu}
          aria-label={isMenuOpen ? 'Close menu' : 'Open menu'}
          aria-expanded={isMenuOpen}
          className={cn('lg:hidden', 'text-black dark:text-white')}
        >
          {isMenuOpen ? <X /> : <Menu />}
        </button>
      </div>

      <AnimatePresence>
        {isMenuOpen && (
          <NavMobileMenu
            links={links}
            actions={actions}
            search={search}
            profile={profile}
            onNavigate={closeMenu}
          />
        )}
      </AnimatePresence>
    </header>
  )
}
