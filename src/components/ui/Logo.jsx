import logo from '@/assets/brand/logo.svg'
import logoOnDark from '@/assets/brand/logo-on-dark.svg'
import { useTheme } from '@/providers/ThemeContext'
import { SITE_CONFIG } from '@/config/site'
import { cn } from '@/utils/cn'

/**
 * The salon's logo — the client's artwork traced to SVG, so it stays sharp at
 * any size. Its black lettering flips to white on dark surfaces: by default
 * it follows the site theme; pass `surface="dark" | "light"` to pin it for a
 * surface that doesn't change with the theme. The admin panel and POS app
 * ship the same two files (src/assets/brand).
 */
export function Logo({ surface, className }) {
  const { theme } = useTheme()
  const onDark = surface ? surface === 'dark' : theme === 'dark'

  return (
    <img
      src={onDark ? logoOnDark : logo}
      alt={SITE_CONFIG.fullName}
      width="1080"
      height="1080"
      decoding="async"
      draggable="false"
      className={cn('h-14 w-14 shrink-0 select-none', className)}
    />
  )
}
