import { createContext, useContext, useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { AnimatePresence, motion } from 'framer-motion'
import { cn } from '@/utils/cn'

const AccordionContext = createContext(null)

function useAccordionContext() {
  const context = useContext(AccordionContext)
  if (!context) throw new Error('AccordionItem must be used within an Accordion')
  return context
}

/**
 * @param {'single'|'multiple'} type single closes previously-open items; multiple allows several open at once
 * @param {string|string[]} [defaultValue] value(s) open on mount
 * @example
 * <Accordion type="single" defaultValue="faq-1">
 *   <AccordionItem value="faq-1" title="Do you take walk-ins?">Yes, subject to availability.</AccordionItem>
 * </Accordion>
 */
export function Accordion({ type = 'single', defaultValue, className, children }) {
  const [openValues, setOpenValues] = useState(
    () => new Set(defaultValue ? [].concat(defaultValue) : []),
  )

  function toggle(value) {
    setOpenValues((current) => {
      const next = type === 'single' ? new Set() : new Set(current)
      if (current.has(value)) {
        next.delete(value)
      } else {
        next.add(value)
      }
      return next
    })
  }

  return (
    <AccordionContext.Provider value={{ openValues, toggle }}>
      <div className={cn('divide-y divide-neutral-200', className)}>{children}</div>
    </AccordionContext.Provider>
  )
}

export function AccordionItem({ value, title, children, className }) {
  const { openValues, toggle } = useAccordionContext()
  const isOpen = openValues.has(value)
  const panelId = `accordion-panel-${value}`

  return (
    <div className={className}>
      <button
        type="button"
        onClick={() => toggle(value)}
        aria-expanded={isOpen}
        aria-controls={panelId}
        className="flex w-full items-center justify-between py-4 text-left font-medium"
      >
        {title}
        <ChevronDown
          size={18}
          className={cn('shrink-0 transition-transform duration-200', isOpen && 'rotate-180')}
        />
      </button>
      <AnimatePresence initial={false}>
        {isOpen && (
          <motion.div
            id={panelId}
            role="region"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="pb-4 text-sm text-neutral-600">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
