import { createContext, useContext } from 'react'

export const CatalogContext = createContext(null)

/**
 * @returns {{
 *   services: object[], deals: object[], categories: object[], products: object[], staff: object[],
 *   takeStock: (sold: {uuid: string, quantity: number}[]) => void, refreshProducts: () => Promise<void>,
 *   isLoading: boolean, error: Error|null, reload: () => void,
 * }}
 */
export function useCatalog() {
  const context = useContext(CatalogContext)
  if (!context) throw new Error('useCatalog must be used within a CatalogProvider')
  return context
}
