import { memo } from 'react'
import { motion } from 'framer-motion'
import { ArrowRight, BadgeCheck, Clock, Heart, Sparkles, Gem, HandHeart } from 'lucide-react'
import { Button } from '@/components/ui'
import { ROUTES } from '@/constants/routes'
import { useShowPrices } from '@/hooks/useShowPrices'
import { formatCurrency } from '@/utils/currency'
import { serviceArt } from '@/utils/serviceArt'

// Cosmetic-only, keyed by name — real Service rows have no trust-badge
// fields, so the known packages (see DealsPackagesSeeder) keep
// their existing art/badges here. Any deal added later through admin (not
// in this list) still renders correctly via the DEFAULT_* fallbacks below.
const DEAL_PRESENTATION = {
  'Classic Mani-Pedi Combo': {
    badges: [
      { icon: HandHeart, label: 'Hands & Feet' },
      { icon: Sparkles, label: 'Classic Polish' },
      { icon: BadgeCheck, label: 'Sterilised Tools' },
    ],
  },
  'Gel Mani-Pedi Combo': {
    badges: [
      { icon: Clock, label: 'Chip-Free For Weeks' },
      { icon: Gem, label: 'Premium Gel' },
      { icon: Sparkles, label: 'Mirror Shine' },
    ],
  },
  'Bridal Nail Package': {
    badges: [
      { icon: Heart, label: 'Made For Your Big Day' },
      { icon: Gem, label: 'Custom Design' },
      { icon: Clock, label: 'Priority Booking' },
      { icon: Sparkles, label: 'Long Lasting' },
    ],
  },
  "Girls' Day Out (for 2)": {
    badges: [
      { icon: Heart, label: 'Bring A Friend' },
      { icon: Sparkles, label: 'Nail Art Included' },
      { icon: BadgeCheck, label: 'Great Value' },
    ],
  },
}

const DEFAULT_BADGES = [
  { icon: BadgeCheck, label: 'Premium Quality' },
  { icon: Sparkles, label: 'Great Value' },
]

/**
 * Bundled-package card for the "Deals & Packages" page (src/pages/Deals.jsx)
 * — a photo with a "Book Now" overlay and a trust-badge strip, then the
 * package's category, price, title, description and CTA. Backed by a real
 * Service record (category "Deals & Packages") so "Book" pre-selects it in
 * the booking form via `?service=<uuid>`, same as any other service.
 * @param {{uuid:string, name:string, description:string, effective_price:number, category:string, image_url?:string}} service
 * @param {string} [currency] ISO 4217 code
 */
export const DealCard = memo(function DealCard({ service, currency }) {
  const { uuid, name, description, effective_price: price, category } = service
  const presentation = DEAL_PRESENTATION[name]
  const image = serviceArt(service)
  const badges = presentation?.badges ?? DEFAULT_BADGES
  const bookHref = `${ROUTES.BOOK}?service=${uuid}`
  const showPrices = useShowPrices()

  return (
    <motion.div
      whileHover={{ y: -6 }}
      transition={{ duration: 0.25, ease: 'easeOut' }}
      className="shadow-soft hover:shadow-soft-lg flex flex-col overflow-hidden rounded-lg bg-white border border-border transition-shadow duration-300"
    >
      <div className="bg-primary-tint relative aspect-3/4">
        {image && (
          <img
            src={image}
            alt={name}
            loading="lazy"
            className="absolute inset-0 h-full w-full object-cover"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" />
        <Button
          to={bookHref}
          variant="primary"
          pill
          size="sm"
          className="absolute bottom-5 left-1/2 -translate-x-1/2 tracking-[0.15em] uppercase"
        >
          Book Now
        </Button>
      </div>

      <div className="bg-primary-tint flex flex-wrap items-center justify-center gap-x-6 gap-y-2 px-6 py-3">
        {badges.map(({ icon: Icon, label }) => (
          <span
            key={label}
            className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wide text-neutral-600 uppercase"
          >
            <Icon size={14} className="text-primary-text shrink-0" />
            {label}
          </span>
        ))}
      </div>

      <div className="flex flex-1 flex-col gap-4 p-6 sm:p-8">
        <div className="flex items-center justify-between gap-3">
          <span className="text-xs font-semibold tracking-[0.15em] text-neutral-500 uppercase">
            {category}
          </span>
          {showPrices && (
            <span className="rounded-full border border-neutral-200 px-4 py-1.5 text-sm font-medium whitespace-nowrap text-black">
              {formatCurrency(price, currency)}
            </span>
          )}
        </div>

        <h3 className="font-display text-primary-text font-semibold tracking-[0.04em] text-2xl">{name}</h3>
        <p className="flex-1 text-neutral-500">{description}</p>

        <Button to={bookHref} variant="dark" size="md" className="w-fit gap-2">
          Book This Deal
          <ArrowRight size={16} />
        </Button>
      </div>
    </motion.div>
  )
})
