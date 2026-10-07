const BRANCH_KEY = 'admin_selected_branch'

/**
 * Remembers which branch the Super Admin last focused in the branch switcher,
 * so a refresh doesn't silently widen the view back to "All branches".
 * Read synchronously by the axios interceptor (services/api/client.js), which
 * is why it lives outside Redux like tokenStorage does.
 *
 * Stores `null` for "All branches".
 */
export const branchStorage = {
  get: () => {
    try {
      return localStorage.getItem(BRANCH_KEY) || null
    } catch {
      return null
    }
  },

  set: (uuid) => {
    try {
      if (uuid) localStorage.setItem(BRANCH_KEY, uuid)
      else localStorage.removeItem(BRANCH_KEY)
    } catch {
      // Storage blocked (private mode) — the selection just won't survive a refresh.
    }
  },
}
