import { createContext, useContext } from 'react'

export const SyncContext = createContext(null)

/**
 * The till's connection and outbox.
 *
 * @returns {{
 *   scope: string,
 *   deviceId: string|null,
 *   connection: 'online'|'offline',
 *   status: {state: 'online'|'offline'|'syncing'|'failed'|'pending', pending: number, needsReconciliation: number},
 *   rows: object[],
 *   syncedVersion: number,
 *   submit: (entry: object, options?: {waitMs?: number}) => Promise<{status: 'synced'|'queued', row: object, response?: any}>,
 *   syncNow: () => Promise<any>,
 *   retry: (row: object) => Promise<void>,
 *   markReconciled: (row: object) => Promise<void>,
 *   rememberSession: (ref: string, serverUuid: string) => void,
 * }}
 */
export function useSync() {
  const context = useContext(SyncContext)
  if (!context) throw new Error('useSync must be used within a SyncProvider')
  return context
}
