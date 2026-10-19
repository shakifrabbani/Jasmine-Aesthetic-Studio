import { createContext, useContext } from 'react'

export const TabsContext = createContext(null)

/**
 * The cashier's billing tabs (see TabsProvider and lib/tabs.js).
 *
 * @returns {{
 *   tabs: {id: string, number: number, cart: object}[],
 *   activeId: string,
 *   active: {id: string, number: number, cart: object},
 *   limit: number,
 *   canAdd: boolean,
 *   overLimit: boolean,
 *   add: () => void,
 *   select: (id: string) => void,
 *   close: (id: string) => void,
 *   update: (id: string, updater: object|function) => void,
 *   finish: (id: string) => void,
 * }}
 */
export function useTabs() {
  const context = useContext(TabsContext)
  if (!context) throw new Error('useTabs must be used within a TabsProvider')
  return context
}
