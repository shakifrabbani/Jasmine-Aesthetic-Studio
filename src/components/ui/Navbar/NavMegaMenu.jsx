import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { ChevronDown } from 'lucide-react'
import { useDisclosure } from '@/hooks/useDisclosure'
import { cn } from '@/utils/cn'

/**
 * Reusable mega-menu dropdown for a top-level nav item. Opens on hover
 * (trigger + panel share one mouse region so moving between them doesn't
 * close it) and on click/Enter for keyboard and touch users; Escape closes.
 * Hovering a category swaps the preview photo to that category's image.
 *
 * @param {string} label
 * @param {{label:string, to:string, image:{src:string, alt:string}}[]} categories
 * @param {boolean} isTransparent
 */
export function NavMegaMenu({ label, categories, isTransparent }) {
  const { isOpen, open, close, toggle } = useDisclosure()
  const closeTimeoutRef = useRef(null)
  const [previewIndex, setPreviewIndex] = useState(0)
  const activeImage = categories[previewIndex]?.image

  // Always (re)open on the first category's preview image, not whatever was
  // last hovered before the menu closed.
  function handleMouseEnter() {
    clearTimeout(closeTimeoutRef.current)
    if (!isOpen) setPreviewIndex(0)
    open()
  }

  function handleMouseLeave() {
    closeTimeoutRef.current = setTimeout(close, 150)
  }

  function handleTriggerClick() {
    if (!isOpen) setPreviewIndex(0)
    toggle()
  }

  // Otherwise a leave-then-navigate within the 150ms window fires `close()`
  // (stale closure) after this component has already unmounted.
  useEffect(() => () => clearTimeout(closeTimeoutRef.current), [])

  useEffect(() => {
    if (!isOpen) return undefined

    function handleKeyDown(event) {
      if (event.key === 'Escape') close()
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, close])

  return (
    <div className="relative" onMouseEnter={handleMouseEnter} onMouseLeave={handleMouseLeave}>
      <button
        type="button"
        onClick={handleTriggerClick}
        aria-haspopup="true"
        aria-expanded={isOpen}
        className={cn(
          'flex items-center gap-1 text-sm font-medium transition-colors',
          isTransparent
            ? 'text-neutral-700 hover:text-black dark:text-white/90 dark:hover:text-white'
            : 'text-neutral-600 hover:text-black dark:text-white/70 dark:hover:text-white',
        )}
      >
        {label}
        <ChevronDown size={14} className={cn('transition-transform', isOpen && 'rotate-180')} />
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.16 }}
            className="shadow-soft-lg absolute top-full left-1/2 z-[200] mt-3 w-105 -translate-x-1/2 overflow-hidden rounded-lg border border-neutral-100 bg-white p-4 text-black dark:border-white/10 dark:bg-surface-dark dark:text-white"
          >
            <div className="grid grid-cols-2 gap-4">
              <div className="flex flex-col gap-1">
                {categories.map((category, index) => (
                  <Link
                    key={category.label}
                    to={category.to}
                    onClick={close}
                    onMouseEnter={() => setPreviewIndex(index)}
                    onFocus={() => setPreviewIndex(index)}
                    className={cn(
                      'rounded-full px-4 py-3 text-sm font-semibold tracking-wide uppercase transition-colors',
                      index === previewIndex
                        ? 'bg-neutral-100 text-black dark:bg-white/10 dark:text-white'
                        : 'text-neutral-600 hover:bg-neutral-50 dark:text-white/70 dark:hover:bg-white/5',
                    )}
                  >
                    {category.label}
                  </Link>
                ))}
              </div>

              {activeImage && (
                <div className="relative aspect-4/5 overflow-hidden rounded-lg">
                  <AnimatePresence mode="wait">
                    <motion.img
                      key={activeImage.src}
                      src={activeImage.src}
                      alt={activeImage.alt}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.15 }}
                      className="absolute inset-0 h-full w-full object-cover"
                    />
                  </AnimatePresence>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
