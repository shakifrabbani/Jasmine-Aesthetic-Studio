import { MapPin, Phone, Mail, Clock } from 'lucide-react'
import { FooterShell, Logo } from '@/components/ui'
import { SITE_CONFIG } from '@/config/site'
import { ROUTES, STUDIO_BASE } from '@/constants/routes'
import { useFooterContent, usePublicBranches, useWebsiteSettings } from '@/hooks/usePublicContent'
import { getTodayHoursLabel } from '@/utils/businessHours'
import { socialLinksFrom } from '@/utils/social'


const FALLBACK_QUICK_LINKS = [
  { label: 'Home', to: ROUTES.HOME },
  { label: 'About Us', to: ROUTES.ABOUT },
  { label: 'Services', to: '/#services' },
  { label: 'Gallery', to: '/#gallery' },
  { label: 'Pricing', to: '/#pricing' },
  { label: 'Contact', to: '/#contact' },
]

const LEGAL_LINKS = [
  { label: 'Privacy Policy', to: ROUTES.PRIVACY },
  { label: 'Terms & Conditions', to: ROUTES.TERMS },
]

/**
 * App-specific wiring over the generic ui/FooterShell — supplies the salon's
 * logo, quick/services links, social handles, and contact info, all from
 * the CMS (Website Settings + Footer Links), falling back to SITE_CONFIG
 * while loading or if either call fails.
 */
export function Footer() {
  const { data: footer } = useFooterContent()
  const { data: settings } = useWebsiteSettings()
  const { data: branches } = usePublicBranches()

  const quickLinks = footer?.quick_links?.length
    ? footer.quick_links.map((link) => ({ label: link.label, to: link.url }))
    : FALLBACK_QUICK_LINKS
  const servicesLinks = footer?.services_links?.length
    ? footer.services_links.map((link) => ({ label: link.label, to: link.url }))
    : []

  const socialLinks = socialLinksFrom(footer?.social_media)

  // Multi-branch: with no single salon-wide address set, list the branches
  // themselves (each one's full details live in the Contact section).
  const branchNames = (branches ?? []).map((branch) => (branch.city ? `${branch.name}, ${branch.city}` : branch.name))
  const address = settings?.address || branchNames.join(' · ') || SITE_CONFIG.contact.address
  const phone = settings?.phone || branches?.find((branch) => branch.phone)?.phone || SITE_CONFIG.contact.phone
  const email = settings?.email || SITE_CONFIG.contact.email
  const hours = getTodayHoursLabel(settings?.business_hours) || SITE_CONFIG.contact.hours

  const contactInfo = [
    { icon: MapPin, label: branchNames.length > 1 && !settings?.address ? 'Branches' : 'Address', value: address, href: `${STUDIO_BASE}/#contact` },
    { icon: Phone, label: 'Phone', value: phone, href: phone && `tel:${phone.replace(/[^\d+]/g, '')}` },
    { icon: Mail, label: 'Email', value: email, href: email && `mailto:${email}` },
    { icon: Clock, label: 'Hours', value: hours },
  ].filter((item) => item.value)

  const salonName = footer?.salon_name || SITE_CONFIG.name

  return (
    <FooterShell
      logo={<Logo surface="dark" layout="stacked" markClassName="w-44" />}
      description={SITE_CONFIG.description}
      socialLinks={socialLinks}
      quickLinks={quickLinks}
      services={servicesLinks}
      contactInfo={contactInfo}
      copyright={`© ${new Date().getFullYear()} ${salonName}. All Rights Reserved.`}
      legalLinks={LEGAL_LINKS}
    />
  )
}
