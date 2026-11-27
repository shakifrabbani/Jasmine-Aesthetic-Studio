import { Moon, Sun } from 'lucide-react'
import { useTheme } from '@/providers/ThemeContext'
import { cn } from '@/utils/cn'

/**
 * Light/dark toggle wired to providers/ThemeProvider. `isTransparent` swaps
 * the icon color for legibility when rendered over the hero; `onDark` pins it
 * white, for a bar that is burgundy in both themes.
 */
export function ThemeToggle({ isTransparent, onDark, className }) {
  const { theme, toggleTheme } = useTheme()
  const isDark = theme === 'dark'

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      className={cn(
        'inline-flex h-9 w-9 items-center justify-center rounded-full transition-colors',
        onDark
          ? 'text-white/90 hover:bg-white/10'
          : isTransparent
            ? 'text-neutral-700 hover:bg-black/5 dark:text-white/90 dark:hover:bg-white/10'
            : 'text-neutral-600 hover:bg-neutral-100 dark:text-white/70 dark:hover:bg-white/10',
        className,
      )}
    >
      {isDark ? <Sun size={18} /> : <Moon size={18} />}
    </button>
  )
}
