import { env } from '../config/env.js'

/**
 * Keys for the till's local store. Everything is filed under the backend it
 * came from and the branch it belongs to, so a till can never read — or
 * sync — one branch's (or one installation's) records as another's:
 *
 * - branchScope: the counter session, the outbox, the cached menu/team.
 *   Shared by every POS login of that branch at this computer, so one
 *   cashier's unsynced sales are still sent if another signs in.
 * - loginScope:  one cashier's billing tabs (their tab allowance is theirs).
 */
const origin = (() => {
  try {
    return new URL(env.apiUrl).origin
  } catch {
    return String(env.apiUrl)
  }
})()

export const branchScope = (branchUuid) => `${origin}|${branchUuid}`
export const loginScope = (branchUuid, userUuid) => `${origin}|${branchUuid}|${userUuid}`

/** The branch a scope belongs to (for the sign-in screen's "still to sync" list). */
export function parseScope(scope) {
  const [api, branch, login] = String(scope).split('|')
  return { api, branch, login: login ?? null, thisBackend: api === origin }
}

/** Has the server confirmed this login recently enough to keep working offline? */
export function offlineAllowed(verifiedAt, authHours, now = Date.now()) {
  const at = verifiedAt ? Date.parse(verifiedAt) : NaN
  return Number.isFinite(at) && now - at >= 0 && now - at < Math.max(0, Number(authHours) || 0) * 3600_000
}
