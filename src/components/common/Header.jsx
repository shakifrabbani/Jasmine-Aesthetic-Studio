import { Link } from 'react-router-dom'
import { Navbar, Button, Logo } from '@/components/ui'
import { ROUTES } from '@/constants/routes'
import { SITE_CONFIG } from '@/config/site'
import { SERVICES_MEGA_MENU } from '@/data/megaMenu'
import { SERVICE_SEARCH } from '@/data/services'
import { useIsHomeRoute } from '@/hooks/useIsHomeRoute'

const NAV_LINKS = [
  { to: ROUTES.HOME, label: 'Home' },
  { to: ROUTES.ABOUT, label: 'About' },
  { label: 'Services', megaMenu: SERVICES_MEGA_MENU },
  { to: '/#team', label: 'Staff' },
  { to: '/#gallery', label: 'Gallery' },
  { to: '/#pricing', label: 'Pricing' },
  { to: '/#contact', label: 'Contact' },
]

const SEARCH_DATA = SERVICE_SEARCH.map((term) => ({
  id: term,
  label: term,
  to: `${ROUTES.SERVICES}?q=${encodeURIComponent(term)}`,
}))

/**
 * App-specific wiring over the generic ui/Navbar — supplies the salon's brand,
 * routes, mega menu content, search data, and CTA. The navbar is
 * transparent-over-hero only on the Home route, which has a dark hero
 * section behind it; every other page needs the solid variant from the start.
 */
export function Header() {
  const isHome = useIsHomeRoute()

  return (
    <Navbar
      brand={
        <Link to={ROUTES.HOME} aria-label={`${SITE_CONFIG.fullName} — home`} className="block">
          <Logo className="h-12 w-12 md:h-16 md:w-16" />
        </Link>
      }
      links={NAV_LINKS}
      transparentOnTop={isHome}
      search={{ data: SEARCH_DATA, placeholder: 'Search services…' }}
      actions={
        <Button to={ROUTES.BOOK} variant="primary" size="sm">
          Book Appointment
        </Button>
      }
    />
  )
}
