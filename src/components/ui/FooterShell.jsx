import { Link } from 'react-router-dom'
import { cn } from '@/utils/cn'

function FooterLinkColumn({ title, links }) {
  return (
    <div>
      <h2 className="text-sm font-semibold tracking-wide text-black dark:text-white uppercase">{title}</h2>
      <ul className="mt-5 flex flex-col gap-3">
        {links.map((link) => (
          <li key={link.label}>
            <Link
              to={link.to}
              className="hover:text-primary text-sm text-neutral-600 dark:text-white/60 transition-colors"
            >
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}

/**
 * Generic, brand-agnostic luxury footer. All content is passed in as props
 * so it carries no app-specific data — see components/common/Footer.jsx
 * for the salon-specific wiring.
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
    <footer className={cn('bg-background-alt border-t border-border text-black dark:border-transparent dark:bg-black dark:text-white', className)}>
      <div className="mx-auto max-w-7xl px-6 py-16 xl:px-20">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <div className="text-lg font-semibold tracking-wide">{logo}</div>
            {description && <p className="mt-4 max-w-xs text-sm text-neutral-600 dark:text-white/60">{description}</p>}
            {socialLinks.length > 0 && (
              <div className="mt-6 flex gap-3">
                {socialLinks.map(({ label, href, icon: Icon }) => (
                  <a
                    key={label}
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={label}
                    className="hover:border-primary hover:text-primary inline-flex h-9 w-9 items-center justify-center rounded-full border border-black/10 dark:border-white/15 text-neutral-600 dark:text-white/70 transition-colors"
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
              <h2 className="text-sm font-semibold tracking-wide text-black dark:text-white uppercase">
                Contact Info
              </h2>
              <ul className="mt-5 flex flex-col gap-4">
                {contactInfo.map(({ icon: Icon, label, value, href }) => (
                  <li key={label} className="flex items-start gap-3">
                    <Icon size={16} className="text-primary mt-0.5 shrink-0" />
                    {href ? (
                      <a
                        href={href}
                        className="hover:text-primary text-sm text-neutral-600 dark:text-white/60 transition-colors"
                      >
                        {value}
                      </a>
                    ) : (
                      <span className="text-sm text-neutral-600 dark:text-white/60">{value}</span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className="mt-14 flex flex-col items-center gap-4 border-t border-black/10 dark:border-white/10 pt-6 sm:flex-row sm:justify-between">
          {copyright && <p className="text-xs text-neutral-600 dark:text-white/60">{copyright}</p>}
          {legalLinks.length > 0 && (
            <div className="flex gap-5">
              {legalLinks.map((link) => (
                <Link
                  key={link.label}
                  to={link.to}
                  className="hover:text-primary text-xs text-neutral-600 dark:text-white/60 transition-colors"
                >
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
