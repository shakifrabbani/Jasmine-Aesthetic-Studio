import { responsiveImage } from '@/utils/responsiveImage'
import { memo } from 'react'
import { motion } from 'framer-motion'
import { Clock, Sparkles } from 'lucide-react'
import { Button } from '@/components/ui'
import { ROUTES } from '@/constants/routes'
import { useShowPrices } from '@/hooks/useShowPrices'
import { priceLabel } from '@/utils/priceLabel'
import { serviceArt } from '@/utils/serviceArt'

/**
 * Reusable premium service card: image (or the brand's nail illustration for
 * its category when the admin hasn't uploaded a photo), title, duration,
 * price, and a Book button.
 * Used by the Services section grid.
 * @param {{uuid:string, name:string, effective_price:number, duration_minutes:number, image_url?:string}} service
 * @param {string} [currency] ISO 4217 code, e.g. "AED" — from WebsiteSetting
 */
export const ServiceCard = memo(function ServiceCard({ service, currency }) {
  const { uuid, name, effective_price: price, duration_minutes: durationMinutes } = service
  const image = serviceArt(service)
  const showPrices = useShowPrices()

  return (
    <motion.div
      id={uuid}
      whileHover={{ y: -6 }}
      transition={{ duration: 0.25, ease: 'easeOut' }}
      className="group shadow-soft hover:shadow-soft-lg scroll-mt-24 flex h-full flex-col overflow-hidden rounded-lg bg-white border border-border transition-shadow duration-300"
    >
      <div className="bg-primary-tint relative aspect-4/5 shrink-0">
        <div className="h-full w-full overflow-hidden">
          <img
            {...responsiveImage(image)}
            alt={name}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-110"
          />
        </div>

        {/* Positioned relative to this un-clipped wrapper (not the overflow-hidden
            one above) so the badge isn't cut off by the image's own clip box. */}
        <span className="text-primary shadow-soft absolute -bottom-4 left-4 inline-flex h-9 w-9 items-center justify-center rounded-full bg-white">
          <Sparkles size={16} />
        </span>
      </div>

      <div className="flex flex-1 flex-col p-5 pt-7">
        {/* No line-clamp — full name always shows, never cut off. `h-full`
            on the outer card + Grid/Slider's default align-items: stretch
            makes every card in the row exactly as tall as the tallest
            one's content, so all cards stay the same size — a longer name
            just leaves more breathing room on the shorter cards rather
            than shrinking/cutting anything. */}
        <h3 className="font-display text-primary-text font-semibold tracking-[0.04em] text-[17px] leading-snug">{name}</h3>

        {durationMinutes && (
          <div className="mt-1 flex items-center gap-1.5 text-sm text-neutral-400">
            <Clock size={14} />
            {durationMinutes} min
          </div>
        )}

        <div className="mt-4 flex flex-1 items-end justify-between">
          {showPrices && <span className="text-primary-text font-semibold">{priceLabel(service, currency, price)}</span>}
          <Button to={`${ROUTES.BOOK}?service=${uuid}`} size="sm" variant="primary" className="ml-auto">
            Book
          </Button>
        </div>
      </div>
    </motion.div>
  )
})
