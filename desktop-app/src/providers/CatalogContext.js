import { createContext, useContext } from 'react'

export const CatalogContext = createContext(null)

/**
 * @returns {{
 *   services: object[], deals: object[], categories: object[], staff: object[],
 *   isLoading: boolean, error: Error|null, reload: () => void,
 * }}
 */
export function useCatalog() {
  const context = useContext(CatalogContext)
  if (!context) throw new Error('useCatalog must be used within a CatalogProvider')
  return context
}
