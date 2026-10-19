import { createContext, useContext } from 'react'

export const RegisterContext = createContext(null)

/**
 * This till's counter: its open session (Day Open → Counter Close) and the
 * drawer's figures.
 *
 * @returns {{
 *   loaded: boolean,
 *   available: boolean,          // false against a server without counters (older backend)
 *   counter: {uuid: string, name: string}|null,
 *   session: object|null,        // the open session (see lib/register.js fromServerSession)
 *   drawer: object|null,         // lib/register.js drawerFigures()
 *   needsDayOpen: boolean,
 *   notice: string|null,
 *   lastClose: object|null,
 *   refresh: () => Promise<void>,
 *   openCounter: (input: {openingCash: number, note?: string}) => Promise<void>,
 *   recordMovement: (input: {type: string, amount: number, reason: string, expenseCategory?: string}) => Promise<object>,
 *   closeCounter: (input: {counted: number, note?: string}) => Promise<object>,
 *   transactionFields: () => {session_ref: string|null, depends_on: string|null},
 *   dismissLastClose: () => void,
 * }}
 */
export function useRegister() {
  const context = useContext(RegisterContext)
  if (!context) throw new Error('useRegister must be used within a RegisterProvider')
  return context
}
