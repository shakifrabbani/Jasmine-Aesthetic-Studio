import { createContext, useContext } from 'react'

export const SessionContext = createContext(null)

/**
 * @returns {{
 *   status: 'booting'|'signedOut'|'ready'|'locked',
 *   user: object|null,
 *   branch: object|null,
 *   settings: {salon_name?: string, currency?: string, logo_url?: string, kiosk_media_url?: string, kiosk_media_type?: string}|null,
 *   paymentMethods: {value: string, label: string}[],
 *   tabLimit: number,
 *   authHours: number,
 *   verifiedAt: string|null,
 *   notice: string|null,
 *   revalidate: () => Promise<void>,
 *   login: (credentials: {email: string, password: string}) => Promise<void>,
 *   logout: () => Promise<void>,
 * }}
 */
export function useSession() {
  const context = useContext(SessionContext)
  if (!context) throw new Error('useSession must be used within a SessionProvider')
  return context
}
