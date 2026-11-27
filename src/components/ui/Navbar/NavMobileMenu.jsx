import { useState } from 'react'
import { NavLink, Link } from 'react-router-dom'
import { Search } from 'lucide-react'
import { motion } from 'framer-motion'
import { Accordion, AccordionItem } from '@/components/ui/Accordion'
import { ThemeToggle } from '@/components/ui/ThemeToggle'
import { cn } from '@/utils/cn'

/**
 * Slide-down panel shown below the `lg` breakpoint. Mega-menu links become
 * an Accordion (touch-friendly, no hover needed); search is an always-visible
 * inline field instead of NavSearch's expand-on-click (there's already room).
 */
export function NavMobileMenu({ links, actions, search, profile, onNavigate }) {
  const [query, setQuery] = useState('')

  const results =
    search && query.trim().length > 0
      ? search.data
          .filter((item) => item.label.toLowerCase().includes(query.trim().toLowerCase()))
          .slice(0, 5)
      : []

  return (
    <motion.nav
      initial={{ height: 0, opacity: 0 }}
      animate={{ height: 'auto', opacity: 1 }}
      exit={{ height: 0, opacity: 0 }}
      transition={{ duration: 0.2 }}
      className="overflow-hidden border-t border-neutral-100 bg-white text-black lg:hidden dark:border-white/10 dark:bg-surface-dark dark:text-white"
    >
      <div className="flex flex-col gap-4 px-6 py-4">
        {search && (
          <div className="relative">
            <div className="flex items-center gap-2 rounded-full border border-neutral-200 px-4 py-2 dark:border-white/10">
              <Search size={16} className="shrink-0 text-neutral-400" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={search.placeholder}
                className="w-full bg-transparent text-sm text-black outline-none placeholder:text-neutral-400 dark:text-white"
              />
            </div>
            {results.length > 0 && (
              <ul className="mt-2 rounded-lg border border-neutral-100 bg-white p-2 dark:border-white/10 dark:bg-surface-dark">
                {results.map((item) => (
                  <li key={item.id}>
                    <Link
                      to={item.to}
                      onClick={onNavigate}
                      className="block rounded-md px-3 py-2 text-sm text-black dark:text-white"
                    >
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        <div className="flex flex-col">
          {links.map((link) =>
            link.megaMenu ? (
              <Accordion key={link.label} type="single">
                <AccordionItem value={link.label} title={link.label}>
                  <ul className="flex flex-col gap-3">
                    {link.megaMenu.categories.map((category) => (
                      <li key={category.label}>
                        <Link
                          to={category.to}
                          onClick={onNavigate}
                          className="text-sm text-neutral-600 dark:text-white/70"
                        >
                          {category.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </AccordionItem>
              </Accordion>
            ) : (
              <NavLink
                key={link.to}
                to={link.to}
                end
                onClick={onNavigate}
                className={({ isActive }) =>
                  cn(
                    'border-b border-neutral-100 py-3 text-sm font-medium text-neutral-600 dark:border-white/10 dark:text-white/70',
                    isActive && 'text-black dark:text-white',
                  )
                }
              >
                {link.label}
              </NavLink>
            ),
          )}
        </div>

        {profile && (
          <div className="flex flex-col gap-3 border-t border-neutral-100 pt-4 dark:border-white/10">
            {profile.user
              ? profile.items.map((item) => (
                  <Link
                    key={item.label}
                    to={item.to ?? '#'}
                    onClick={onNavigate}
                    className="text-sm text-neutral-600 dark:text-white/70"
                  >
                    {item.label}
                  </Link>
                ))
              : ['Log In', 'Sign Up'].map((label) => (
                  <Link
                    key={label}
                    to="#"
                    onClick={onNavigate}
                    className="text-sm text-neutral-600 dark:text-white/70"
                  >
                    {label}
                  </Link>
                ))}
          </div>
        )}

        <div className="flex items-center justify-between border-t border-neutral-100 pt-4 dark:border-white/10">
          <span className="text-sm text-neutral-500 dark:text-white/50">Theme</span>
          <ThemeToggle />
        </div>

        {actions}
      </div>
    </motion.nav>
  )
}
