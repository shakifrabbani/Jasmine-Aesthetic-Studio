/**
 * The POS UI's only door to the desktop shell (electron/preload.cjs →
 * window.pos). Every call has a browser fallback, so the same UI also runs
 * under plain `vite` in a browser during development — there, the session
 * lives in localStorage instead of the OS-encrypted file, and printing falls
 * back to the browser's own print dialog.
 */
const bridge = typeof window !== 'undefined' ? window.pos : undefined

const SESSION_KEY = 'pos_dev_session'
const PREFS_KEY = 'pos_dev_prefs'

function readLocal(key, fallback) {
  try {
    const raw = localStorage.getItem(key)
    return raw ? JSON.parse(raw) : fallback
  } catch {
    return fallback
  }
}

function writeLocal(key, value) {
  try {
    if (value === null) localStorage.removeItem(key)
    else localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Storage blocked — the session just won't survive a reload.
  }
}

export const isDesktop = Boolean(bridge)

export const platform = {
  session: {
    get: async () => (bridge ? bridge.session.get() : readLocal(SESSION_KEY, null)),
    set: async (value) => (bridge ? bridge.session.set(value) : writeLocal(SESSION_KEY, value)),
    clear: async () => (bridge ? bridge.session.clear() : writeLocal(SESSION_KEY, null)),
  },

  prefs: {
    get: async () => (bridge ? bridge.prefs.get() : readLocal(PREFS_KEY, {})),
    set: async (patch) => {
      if (bridge) return bridge.prefs.set(patch)
      const next = { ...readLocal(PREFS_KEY, {}), ...patch }
      writeLocal(PREFS_KEY, next)
      return next
    },
  },

  printers: async () => (bridge ? bridge.printers() : []),

  /** Prints the current page (only `.receipt` is visible to print CSS). */
  print: async () => {
    if (!bridge) {
      window.print()
      return { success: true }
    }
    return bridge.print()
  },

  appInfo: async () => (bridge ? bridge.appInfo() : { version: 'dev', isPackaged: false }),
}
