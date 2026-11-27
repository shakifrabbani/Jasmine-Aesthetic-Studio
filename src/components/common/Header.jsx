import { Link } from 'react-router-dom'
import { Navbar, Button, Logo } from '@/components/ui'
import { ROUTES } from '@/constants/routes'
import { SITE_CONFIG } from '@/config/site'
import { SERVICES_MEGA_MENU } from '@/data/megaMenu'
import { SERVICE_SEARCH } from '@/data/services'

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
 * routes, mega menu content, search data, and CTA: a crimson band with a gold
 * rule on every page, as the clinic's header.
 */
export function Header() {
  return (
    <Navbar
      brand={
        <Link to={ROUTES.HOME} aria-label={`${SITE_CONFIG.fullName} — home`} className="block">
          <Logo surface="dark" markClassName="h-9 md:h-11" />
        </Link>
      }
      links={NAV_LINKS}
      onBrand
      className="border-gold border-b-2 bg-primary shadow-md"
      search={{ data: SEARCH_DATA, placeholder: 'Search services…' }}
      actions={
        <Button to={ROUTES.BOOK} variant="light" size="sm">
          Book Appointment
        </Button>
      }
    />
  )
}
