import { motion } from 'framer-motion'
import { Button } from '@/components/ui'
import { useHomeContent } from '@/providers/HomeContentContext'
import offerImg from '@/assets/images/nails/promo.webp'

// "Get 20% Off" — offer.name is the second heading line (a short tagline,
// e.g. "On Your First Visit"), not repeated discount text.
function discountHeadline(offer) {
  return offer.discount_type === 'percentage'
    ? `Get ${offer.discount_value}% Off`
    : `Get ${offer.discount_value} Off`
}

/**
 * Slim "Special Offer" banner, right under Services — the evergreen,
 * no-countdown presentation of the same CMS-managed current offer that
 * PromoBanner.jsx repeats (with urgency framing) further down the page
 * before Contact. Admin-managed via the existing Offers page — whichever
 * offer is currently active there is what shows here. `id="offer"` is the
 * nav/mega-menu anchor target — only this section carries it, not
 * PromoBanner's copy of the same content.
 * Renders nothing when there's no active offer (a banner promising a
 * discount that isn't actually configured would be actively misleading) —
 * only shows a generic, non-specific fallback if the API call itself fails.
 */
export function Offer() {
  const { data, isLoading, error } = useHomeContent()
  const offer = data?.offer

  if (isLoading) return null

  if (error) {
    return (
      <section id="offer" className="relative scroll-mt-24 overflow-hidden bg-primary-tint dark:bg-surface-dark text-black dark:text-white">
        <div className="mx-auto flex max-w-[1600px] flex-col items-start px-6 py-10 lg:px-16 xl:px-24">
          <span className="text-primary-text dark:text-primary-light text-xs font-semibold tracking-[0.2em] uppercase">Special Offer</span>
          <h2 className="font-display mt-3 text-3xl leading-tight font-semibold xl:text-4xl">Ask Us About Current Promotions</h2>
          <p className="mt-4 max-w-md text-neutral-600 dark:text-white/60">Get in touch to hear about our latest offers and packages.</p>
          <Button to="/#contact" variant="primary" size="lg" className="mt-6 tracking-wide uppercase">
            Contact Us
          </Button>
        </div>
      </section>
    )
  }

  if (!offer) return null

  return (
    <section id="offer" className="relative scroll-mt-24 overflow-hidden bg-primary-tint dark:bg-surface-dark text-black dark:text-white">
      <div className="mx-auto grid max-w-[1600px] lg:grid-cols-2 lg:items-center">
        <motion.div
          initial={{ opacity: 0, x: -24 }}
          whileInView={{ opacity: 1, x: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.5 }}
          className="flex flex-col justify-center px-6 py-10 lg:px-16 xl:px-24"
        >
          <span className="text-primary-text dark:text-primary-light text-xs font-semibold tracking-[0.2em] uppercase">Special Offer</span>
          <h2 className="font-display mt-3 text-3xl leading-tight font-semibold xl:text-4xl">
            {discountHeadline(offer)}
            <br />
            {offer.name}
          </h2>
          {offer.description && <p className="mt-4 max-w-md text-neutral-600 dark:text-white/60">{offer.description}</p>}
          {offer.coupon_code && (
            <p className="mt-2 text-sm text-neutral-500 dark:text-white/50">
              Use code <span className="text-primary-text dark:text-primary-light font-semibold">{offer.coupon_code}</span>
            </p>
          )}
          <Button
            to={offer.cta_url || '/book'}
            variant="primary"
            size="lg"
            className="mt-6 tracking-wide uppercase"
          >
            {offer.cta_text || 'Book Now'}
          </Button>
        </motion.div>

        <div className="relative h-80 sm:h-96 lg:h-112">
          <img
            src={offer.banner_image_url || offerImg}
            alt={offer.name}
            loading="lazy"
            className="h-full w-full object-contain"
          />
        </div>
      </div>
    </section>
  )
}
