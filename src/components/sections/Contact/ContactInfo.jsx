import { MapPin, Phone, Mail, Clock } from 'lucide-react'
import { IconBadge } from '@/components/ui'
import { SITE_CONFIG } from '@/config/site'
import { getTodayHoursLabel } from '@/utils/businessHours'

const { contact: fallback } = SITE_CONFIG

/**
 * Contact details list — each item with an href renders as a real link
 * (tel: or mailto:), not just static text. WhatsApp isn't here — it gets
 * its own prominent CTA button in Contact.jsx instead of blending in with
 * this list.
 * @param {object} [settings] the live WebsiteSetting payload — falls back
 * to SITE_CONFIG.contact per-field while loading or if the API call fails.
 */
export function ContactInfo({ settings }) {
  const address = settings?.address || fallback.address
  const phone = settings?.phone || fallback.phone
  const email = settings?.email || fallback.email
  const hours = getTodayHoursLabel(settings?.business_hours) || fallback.hours

  // Rows with nothing configured are left out rather than shown blank (and
  // a blank phone must never become a dead `tel:` link).
  const items = [
    { key: 'address', icon: MapPin, label: 'Address', value: address },
    { key: 'phone', icon: Phone, label: 'Phone', value: phone, href: phone && `tel:${phone.replace(/[^\d+]/g, '')}` },
    { key: 'email', icon: Mail, label: 'Email', value: email, href: email && `mailto:${email}` },
    { key: 'hours', icon: Clock, label: 'Hours', value: hours },
  ].filter((item) => item.value)

  return (
    <div className="flex flex-col gap-6">
      {items.map(({ key, icon: Icon, label, value, href, external }) => {
        const inner = (
          <>
            <IconBadge icon={Icon} size="sm" />
            <span>
              <span className="block text-sm font-medium text-black">{label}</span>
              <span className="block text-sm text-neutral-500">{value}</span>
            </span>
          </>
        )

        return href ? (
          <a
            key={key}
            href={href}
            target={external ? '_blank' : undefined}
            rel={external ? 'noopener noreferrer' : undefined}
            className="flex items-start gap-4 transition-opacity hover:opacity-70"
          >
            {inner}
          </a>
        ) : (
          <div key={key} className="flex items-start gap-4">
            {inner}
          </div>
        )
      })}
    </div>
  )
}
