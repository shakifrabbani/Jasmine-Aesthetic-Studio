import { useCallback, useEffect, useRef, useState } from 'react'
import { Search, X } from 'lucide-react'
import { AnimatePresence, motion } from 'framer-motion'
import { Link } from 'react-router-dom'
import { useDisclosure } from '@/hooks/useDisclosure'
import { useClickOutside } from '@/hooks/useClickOutside'
import { cn } from '@/utils/cn'

/**
 * Icon that expands into a live-filtering search field.
 * @param {{id:string, label:string, to:string}[]} data
 * @param {string} [placeholder]
 * @param {boolean} isTransparent
 */
export function NavSearch({ data = [], placeholder = 'Search services…', isTransparent }) {
  const { isOpen, open, close } = useDisclosure()
  const [query, setQuery] = useState('')
  const inputRef = useRef(null)

  // Stable — useClickOutside's effect (re-)registers its listener whenever
  // this identity changes, so an inline function here would churn the
  // document-level pointerdown listener on every keystroke.
  const reset = useCallback(() => {
    close()
    setQuery('')
  }, [close])

  const containerRef = useClickOutside(reset)

  useEffect(() => {
    if (isOpen) inputRef.current?.focus()
  }, [isOpen])

  const results =
    query.trim().length > 0
      ? data
          .filter((item) => item.label.toLowerCase().includes(query.trim().toLowerCase()))
          .slice(0, 5)
      : []

  return (
    <div ref={containerRef} className="relative flex items-center">
      {!isOpen && (
        <button
          type="button"
          onClick={open}
          aria-label="Search"
          className={cn(
            'inline-flex h-9 w-9 items-center justify-center rounded-full transition-colors',
            isTransparent
              ? 'text-neutral-700 dark:text-white/90 hover:bg-black/5 dark:hover:bg-white/10'
              : 'text-neutral-600 hover:bg-neutral-100 dark:text-white/70 dark:hover:bg-white/10',
          )}
        >
          <Search size={18} />
        </button>
      )}

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ width: 0, opacity: 0 }}
            animate={{ width: 260, opacity: 1 }}
            exit={{ width: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="flex items-center gap-2 rounded-full border border-neutral-200 bg-white px-4 py-2 dark:border-white/10 dark:bg-surface-dark">
              <Search size={16} className="shrink-0 text-neutral-400" />
              <input
                ref={inputRef}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={placeholder}
                className="w-full bg-transparent text-sm text-black outline-none placeholder:text-neutral-400 dark:text-white"
              />
              <button
                type="button"
                onClick={reset}
                aria-label="Close search"
                className="shrink-0 text-neutral-400 hover:text-black dark:hover:text-white"
              >
                <X size={14} />
              </button>
            </div>

            {results.length > 0 && (
              <ul className="shadow-soft-lg absolute top-full right-0 mt-2 w-[260px] rounded-lg border border-neutral-100 bg-white p-2 dark:border-white/10 dark:bg-surface-dark">
                {results.map((item) => (
                  <li key={item.id}>
                    <Link
                      to={item.to}
                      onClick={reset}
                      className="block rounded-md px-3 py-2 text-sm text-black hover:bg-neutral-50 dark:text-white dark:hover:bg-white/5"
                    >
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
