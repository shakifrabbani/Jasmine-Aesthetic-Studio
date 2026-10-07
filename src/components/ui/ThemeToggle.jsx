import { Moon, Sun } from 'lucide-react'
import { useTheme } from '@/providers/ThemeContext'
import { cn } from '@/utils/cn'

/**
 * Light/dark toggle wired to providers/ThemeProvider. `isTransparent` swaps
 * the icon color for legibility when rendered over the hero.
 */
export function ThemeToggle({ isTransparent, className }) {
  const { theme, toggleTheme } = useTheme()
  const isDark = theme === 'dark'

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      className={cn(
        'inline-flex h-9 w-9 items-center justify-center rounded-full transition-colors',
        isTransparent
          ? 'text-neutral-700 dark:text-white/90 hover:bg-black/5 dark:hover:bg-white/10'
          : 'text-neutral-600 hover:bg-neutral-100 dark:text-white/70 dark:hover:bg-white/10',
        className,
      )}
    >
      {isDark ? <Sun size={18} /> : <Moon size={18} />}
    </button>
  )
}
