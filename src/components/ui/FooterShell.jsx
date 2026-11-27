import { Link } from 'react-router-dom'
import { cn } from '@/utils/cn'

const LINK = 'min-w-0 text-sm wrap-anywhere text-white/70 transition-colors hover:text-white'

function FooterHeading({ children }) {
  return (
    <h2 className="text-gold text-xs font-semibold tracking-[0.26em] uppercase">
      {children}
      <span aria-hidden="true" className="bg-brand-champagne mt-3 block h-px w-8" />
    </h2>
  )
}

function FooterLinkColumn({ title, links }) {
  return (
    <div>
      <FooterHeading>{title}</FooterHeading>
      <ul className="mt-5 flex flex-col gap-3">
        {links.map((link) => (
          <li key={link.label}>
            <Link to={link.to} className={LINK}>
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}

/**
 * Generic luxury footer. All content is passed in as props so it carries no
 * app-specific data — see components/common/Footer.jsx for the salon-specific
 * wiring.
 *
 * Always a deep-maroon band (in both site themes), so the brand closes every
 * page the way it opens it; pass a logo built for a dark surface.
 *
 * @param {import('react').ReactNode} logo
 * @param {string} description
 * @param {{ label: string, href: string, icon: import('react').ComponentType }[]} socialLinks
 * @param {{ label: string, to: string }[]} quickLinks
 * @param {{ label: string, to: string }[]} [services]
 * @param {{ icon: import('react').ComponentType, label: string, value: string, href?: string }[]} [contactInfo]
 * @param {string} copyright
 * @param {{ label: string, to: string }[]} [legalLinks]
 */
export function FooterShell({
  logo,
  description,
  socialLinks = [],
  quickLinks = [],
  services = [],
  contactInfo = [],
  copyright,
  legalLinks = [],
  className,
}) {
  return (
    <footer data-on-dark className={cn('border-gold bg-surface-dark border-t-2 text-white', className)}>
      <div className="mx-auto max-w-7xl px-6 py-16 xl:px-20">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <div>{logo}</div>
            {description && <p className="mt-5 max-w-xs text-sm leading-relaxed text-white/70">{description}</p>}
            {socialLinks.length > 0 && (
              <div className="mt-6 flex gap-3">
                {socialLinks.map(({ label, href, icon: Icon }) => (
                  <a
                    key={label}
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={label}
                    className="hover:text-primary inline-flex h-9 w-9 items-center justify-center border-gold/40 rounded-full border text-white/80 transition-colors hover:border-white hover:bg-white"
                  >
                    <Icon size={16} />
                  </a>
                ))}
              </div>
            )}
          </div>

          {quickLinks.length > 0 && <FooterLinkColumn title="Quick Links" links={quickLinks} />}
          {services.length > 0 && <FooterLinkColumn title="Services" links={services} />}

          {contactInfo.length > 0 && (
            <div>
              <FooterHeading>Contact Info</FooterHeading>
              <ul className="mt-5 flex flex-col gap-4">
                {contactInfo.map(({ icon: Icon, label, value, href }) => (
                  <li key={label} className="flex items-start gap-3">
                    <Icon size={16} className="text-primary-light mt-0.5 shrink-0" />
                    {href ? (
                      <a href={href} className={LINK}>
                        {value}
                      </a>
                    ) : (
                      <span className="text-sm text-white/70">{value}</span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className="mt-14 flex flex-col items-center gap-4 border-gold/30 border-t pt-6 sm:flex-row sm:justify-between">
          {copyright && <p className="text-xs text-white/60">{copyright}</p>}
          {legalLinks.length > 0 && (
            <div className="flex gap-5">
              {legalLinks.map((link) => (
                <Link key={link.label} to={link.to} className="text-xs text-white/60 transition-colors hover:text-white">
                  {link.label}
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </footer>
  )
}
