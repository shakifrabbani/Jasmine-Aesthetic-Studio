import { createContext, useContext, useRef, useState } from 'react'
import { cn } from '@/utils/cn'

const TabsContext = createContext(null)

function useTabsContext() {
  const context = useContext(TabsContext)
  if (!context) throw new Error('Tabs.* components must be used within <Tabs>')
  return context
}

/** @example
 * <Tabs defaultValue="services">
 *   <TabList>
 *     <Tab value="services">Services</Tab>
 *   </TabList>
 *   <TabPanel value="services">...</TabPanel>
 * </Tabs>
 */
export function Tabs({ defaultValue, className, children }) {
  const [activeValue, setActiveValue] = useState(defaultValue)
  return (
    <TabsContext.Provider value={{ activeValue, setActiveValue }}>
      <div className={className}>{children}</div>
    </TabsContext.Provider>
  )
}

const ARROW_KEYS = ['ArrowLeft', 'ArrowRight', 'Home', 'End']

export function TabList({ className, children }) {
  const listRef = useRef(null)

  function handleKeyDown(event) {
    if (!ARROW_KEYS.includes(event.key)) return

    const tabs = Array.from(listRef.current.querySelectorAll('[role="tab"]'))
    const currentIndex = tabs.indexOf(document.activeElement)
    let nextIndex = currentIndex

    if (event.key === 'ArrowRight') nextIndex = (currentIndex + 1) % tabs.length
    if (event.key === 'ArrowLeft') nextIndex = (currentIndex - 1 + tabs.length) % tabs.length
    if (event.key === 'Home') nextIndex = 0
    if (event.key === 'End') nextIndex = tabs.length - 1

    event.preventDefault()
    tabs[nextIndex]?.focus()
    tabs[nextIndex]?.click()
  }

  return (
    <div
      ref={listRef}
      role="tablist"
      tabIndex={-1}
      onKeyDown={handleKeyDown}
      className={cn('flex gap-2 border-b border-neutral-200', className)}
    >
      {children}
    </div>
  )
}

export function Tab({ value, children }) {
  const { activeValue, setActiveValue } = useTabsContext()
  const isActive = activeValue === value

  return (
    <button
      type="button"
      role="tab"
      id={`tab-${value}`}
      aria-selected={isActive}
      aria-controls={`tabpanel-${value}`}
      tabIndex={isActive ? 0 : -1}
      onClick={() => setActiveValue(value)}
      className={cn(
        'border-b-2 px-4 py-3 text-sm font-medium transition-colors',
        isActive
          ? 'border-primary text-black'
          : 'border-transparent text-neutral-500 hover:text-black',
      )}
    >
      {children}
    </button>
  )
}

export function TabPanel({ value, children, className }) {
  const { activeValue } = useTabsContext()
  if (activeValue !== value) return null

  return (
    <div
      id={`tabpanel-${value}`}
      role="tabpanel"
      aria-labelledby={`tab-${value}`}
      className={className}
    >
      {children}
    </div>
  )
}
