import { memo } from 'react'
import { motion } from 'framer-motion'
import { Check, Crown } from 'lucide-react'
import { Button } from '@/components/ui'
import { cn } from '@/utils/cn'
import { formatCurrency } from '@/utils/currency'

const PERIOD_LABEL = { monthly: 'month', quarterly: 'quarter', yearly: 'year', one_time: '' }

/** Off-site links (WhatsApp, a call, email) need a plain <a>; site paths stay router links. */
const isExternal = (url) => /^(https?:|tel:|mailto:)/i.test(url)

/**
 * Luxury pricing/comparison card. The `featured` plan gets a gold border,
 * a "Most Popular" badge, and a filled CTA; others stay understated so the
 * featured plan reads as the recommended choice at a glance.
 * The badge and button text/link come from the plan (admin → Pricing Plans),
 * falling back to "Most Popular" / "Choose Plan" → the contact section.
 * @param {{uuid:string, name:string, price:number, billing_period:string, short_description?:string, is_popular:boolean, features:string[], badge_text?:string, cta_text?:string, cta_url?:string}} plan
 * @param {string} [currency] ISO 4217 code
 */
export const PricingCard = memo(function PricingCard({ plan, currency }) {
  const { name, price, billing_period: billingPeriod, short_description: description, is_popular: featured, features = [] } = plan
  const period = PERIOD_LABEL[billingPeriod]
  const ctaUrl = plan.cta_url || '/#contact'
  const ctaLink = isExternal(ctaUrl)
    ? { href: ctaUrl, target: '_blank', rel: 'noopener noreferrer' }
    : { to: ctaUrl }

  return (
    <motion.div
      whileHover={{ y: -6 }}
      transition={{ duration: 0.25, ease: 'easeOut' }}
      className={cn(
        'shadow-soft relative flex h-full flex-col rounded-lg border border-border bg-white p-8 transition-shadow duration-300',
        featured
          ? 'shadow-brand border-primary border-2'
          : 'hover:shadow-soft-lg border border-transparent',
      )}
    >
      {featured && (
        <span className="bg-primary absolute -top-4 left-1/2 inline-flex -translate-x-1/2 items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold text-white">
          <Crown size={14} />
          {plan.badge_text || 'Most Popular'}
        </span>
      )}

      <h3 className="font-display text-primary-text font-semibold tracking-[0.04em] text-xl">{name}</h3>
      {description && <p className="mt-1 text-sm text-neutral-500">{description}</p>}

      <div className="mt-6 flex items-end gap-1">
        <span className="text-primary-text text-4xl font-semibold">{formatCurrency(price, currency)}</span>
        {period && <span className="mb-1 text-sm text-neutral-400">/{period}</span>}
      </div>

      <ul className="mt-8 flex flex-1 flex-col gap-4">
        {features.map((feature) => (
          <li key={feature} className="flex items-start gap-3 text-sm">
            <Check size={18} className="text-primary mt-0.5 shrink-0" />
            <span className="text-black">{feature}</span>
          </li>
        ))}
      </ul>

      <Button
        {...ctaLink}
        variant={featured ? 'primary' : 'secondary'}
        size="md"
        className="mt-8 w-full tracking-wide uppercase"
      >
        {plan.cta_text || 'Choose Plan'}
      </Button>
    </motion.div>
  )
})
