import { motion } from 'framer-motion'
import { Button, CountdownTimer } from '@/components/ui'
import { fadeInUp, staggerContainer } from '@/animations/variants'
import { useHomeContent } from '@/providers/HomeContentContext'
import offerImg from '@/assets/images/nails/promo.webp'

function discountLabel(offer) {
  return offer.discount_type === 'percentage' ? `${offer.discount_value}% Off` : `${offer.discount_value} Off`
}

/**
 * Urgency-framed reminder of the same CMS-managed current offer that
 * sections/Offer.jsx introduces higher up the page — this one adds the
 * countdown (a real `ends_at` date exists to drive it honestly) and sits
 * just before Contact, as a last nudge. `id="offer"` lives on Offer.jsx,
 * not here — only one element on the page may claim that anchor.
 * Renders nothing when there's no active offer (a banner promising a
 * discount that isn't actually configured would be actively misleading) —
 * only shows a generic, non-specific fallback if the API call itself fails.
 */
export function PromoBanner() {
  const { data, isLoading, error } = useHomeContent()
  const offer = data?.offer

  if (isLoading) return null

  if (error) {
    return (
      <section className="relative overflow-hidden bg-primary-tint dark:bg-surface-dark text-black dark:text-white">
        <div className="mx-auto flex max-w-[1600px] flex-col items-start px-6 py-16 lg:px-16 xl:px-24">
          <span className="text-primary-text dark:text-primary-light text-xs font-semibold tracking-[0.2em] uppercase">Special Offers</span>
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
    <section className="relative overflow-hidden bg-primary-tint dark:bg-surface-dark text-black dark:text-white">
      <div className="mx-auto grid max-w-[1600px] lg:grid-cols-2 lg:items-center">
        <div className="relative order-2 h-80 sm:h-96 lg:order-1 lg:h-112">
          <img
            src={offer.banner_image_url || offerImg}
            alt={offer.name}
            loading="lazy"
            className="h-full w-full object-contain"
          />
        </div>

        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.3 }}
          variants={staggerContainer}
          className="order-1 flex flex-col items-start px-6 py-10 lg:order-2 lg:px-16 xl:px-24"
        >
          <motion.span
            variants={fadeInUp}
            className="bg-accent-hover rounded-full px-4 py-1.5 text-xs font-semibold tracking-wide text-white uppercase"
          >
            Limited Time
          </motion.span>

          <motion.h2 variants={fadeInUp} className="font-display mt-4 text-3xl leading-tight font-semibold xl:text-4xl">
            {offer.name} — <span className="text-primary-text dark:text-primary-light">{discountLabel(offer)}</span>
          </motion.h2>

          {offer.description && (
            <motion.p variants={fadeInUp} className="mt-4 max-w-md text-neutral-600 dark:text-white/60">
              {offer.description}
            </motion.p>
          )}

          {offer.coupon_code && (
            <motion.p variants={fadeInUp} className="mt-2 text-sm text-neutral-500 dark:text-white/50">
              Use code <span className="text-primary-text dark:text-primary-light font-semibold">{offer.coupon_code}</span>
            </motion.p>
          )}

          {offer.ends_at && (
            <motion.div variants={fadeInUp} className="mt-8">
              <CountdownTimer targetDate={new Date(offer.ends_at)} />
            </motion.div>
          )}

          <motion.div variants={fadeInUp} className="mt-8">
            <Button to={offer.cta_url || '/#contact'} variant="primary" size="lg" className="tracking-wide uppercase">
              {offer.cta_text || 'Claim Offer Now'}
            </Button>
          </motion.div>
        </motion.div>
      </div>
    </section>
  )
}
