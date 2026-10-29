import { createContext, useContext } from 'react'

export const CartContext = createContext(null)

/**
 * The bill being rung up — shared so a deal tapped on the Deals screen lands
 * in the same cart as services picked on New Sale.
 *
 * A line is `{ id, label, unitPrice, catalogPrice, quantity, serviceUuid | productUuid }`.
 */
export function useCart() {
  const context = useContext(CartContext)
  if (!context) throw new Error('useCart must be used within a CartProvider')
  return context
}
