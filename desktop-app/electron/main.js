import { app, BrowserWindow, Menu, globalShortcut, ipcMain, net, protocol, safeStorage, shell } from 'electron'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { randomUUID } from 'node:crypto'
import { createStore } from './store.js'
import { receiptPrintOptions } from './print.js'
import { probePrinter } from './printerGeometry.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const DIST_DIR = path.join(__dirname, '../dist')

/*
 * Packaged builds are served from a fixed custom origin, app://pos, instead
 * of file://. A file:// page sends `Origin: null` on its API calls, which a
 * backend can't safely allow-list for CORS; app://pos is a real, stable
 * origin that backend/config/cors.php always allows. Must be registered
 * before the app is ready.
 */
const APP_SCHEME = 'app'
const APP_HOST = 'pos'

protocol.registerSchemesAsPrivileged([
  { scheme: APP_SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true } },
])

// Dev only: never let Chromium's disk cache hold onto a Vite module. While
// Vite's dependency pre-bundler runs it can briefly serve a malformed module;
// if the cache captures that, Chromium keeps replaying the broken copy across
// restarts — a white screen that survives even a Vite restart. Packaged
// builds load from the app:// protocol and are unaffected.
if (!app.isPackaged) {
  app.commandLine.appendSwitch('disable-http-cache')
  // Dev/testing only: a separate profile (session, preferences, local store) —
  // e.g. two tills on one machine, or an automated test that must not touch
  // the developer's own signed-in till. Never honoured in a packaged build.
  if (process.env.POS_USER_DATA_DIR) app.setPath('userData', path.resolve(process.env.POS_USER_DATA_DIR))
}

// No File/Edit/View menu — the POS has its own navigation.
Menu.setApplicationMenu(null)

/* ----------------------------------------------------------------------------
 * Session token storage
 *
 * The branch admin's API token is encrypted with the OS keychain/DPAPI
 * (Electron safeStorage) and written to the app's userData folder — never to
 * the renderer's localStorage, where any script on the page could read it.
 * ------------------------------------------------------------------------- */
const sessionFile = () => path.join(app.getPath('userData'), 'pos-session.bin')
const prefsFile = () => path.join(app.getPath('userData'), 'pos-preferences.json')

function readSession() {
  try {
    const raw = fs.readFileSync(sessionFile())
    const json = safeStorage.isEncryptionAvailable() ? safeStorage.decryptString(raw) : raw.toString('utf8')
    return JSON.parse(json)
  } catch {
    return null
  }
}

function writeSession(value) {
  const json = JSON.stringify(value)
  const data = safeStorage.isEncryptionAvailable() ? safeStorage.encryptString(json) : Buffer.from(json, 'utf8')
  fs.writeFileSync(sessionFile(), data)
}

function clearSession() {
  try {
    fs.unlinkSync(sessionFile())
  } catch {
    // Already gone.
  }
}

/** Non-secret, per-till preferences (chosen receipt printer, branch for a Super Admin). */
function readPrefs() {
  try {
    return JSON.parse(fs.readFileSync(prefsFile(), 'utf8'))
  } catch {
    return {}
  }
}

function writePrefs(patch) {
  const next = { ...readPrefs(), ...patch }
  fs.writeFileSync(prefsFile(), JSON.stringify(next, null, 2))
  return next
}

/* ----------------------------------------------------------------------------
 * The durable local store (electron/store.js): billing tabs, the counter
 * session, cached menu, and the outbox of transactions waiting to sync.
 * Opened on first use, after the app is ready (userData must exist).
 * ------------------------------------------------------------------------- */
let store = null
function localStore() {
  if (!store) {
    const sealed = 'enc:'
    store = createStore(path.join(app.getPath('userData'), 'pos-local.db'), {
      seal: (text) => (safeStorage.isEncryptionAvailable() ? sealed + safeStorage.encryptString(text).toString('base64') : text),
      open: (text) => (text.startsWith(sealed) ? safeStorage.decryptString(Buffer.from(text.slice(sealed.length), 'base64')) : text),
    })
    store.prune()
  }
  return store
}

ipcMain.handle('pos:store:get', (_e, scope, key) => localStore().kvGet(scope, key))
ipcMain.handle('pos:store:set', (_e, scope, key, value) => localStore().kvSet(scope, key, value))
ipcMain.handle('pos:store:delete', (_e, scope, key) => localStore().kvDelete(scope, key))
ipcMain.handle('pos:outbox:add', (_e, scope, entry) => localStore().outboxAdd(scope, entry))
ipcMain.handle('pos:outbox:list', (_e, scope) => localStore().outboxList(scope))
ipcMain.handle('pos:outbox:update', (_e, scope, id, patch) => localStore().outboxUpdate(scope, id, patch))
ipcMain.handle('pos:outbox:waiting', () => localStore().outboxWaiting())

/** This computer's till id — made once, kept with the preferences; it names the counter on the server. */
ipcMain.handle('pos:device:id', () => {
  const prefs = readPrefs()
  if (prefs.deviceId) return prefs.deviceId
  return writePrefs({ deviceId: randomUUID() }).deviceId
})

ipcMain.handle('pos:session:get', () => readSession())
ipcMain.handle('pos:session:set', (_event, value) => {
  writeSession(value)
  return true
})
ipcMain.handle('pos:session:clear', () => {
  clearSession()
  return true
})
ipcMain.handle('pos:prefs:get', () => readPrefs())
ipcMain.handle('pos:prefs:set', (_event, patch) => writePrefs(patch))
ipcMain.handle('pos:app:info', () => ({ version: app.getVersion(), isPackaged: app.isPackaged }))

/* ----------------------------------------------------------------------------
 * Printing
 *
 * Receipts print silently straight to a printer (no Chromium print-preview
 * dialog, which is clumsy at a busy counter). The till can pick its receipt
 * printer in POS Settings; otherwise the OS default printer is used. The
 * renderer sends the receipt's page size (see electron/print.js).
 * ------------------------------------------------------------------------- */
ipcMain.handle('pos:printers:list', async (event) => {
  const printers = await event.sender.getPrintersAsync()
  return printers.map((p) => ({ name: p.name, displayName: p.displayName || p.name, isDefault: p.isDefault }))
})

// How wide the printer really prints (its driver's printable area) — the receipt is laid out to it.
ipcMain.handle('pos:printer:geometry', (_event, name) => probePrinter(typeof name === 'string' ? name : null))

ipcMain.handle(
  'pos:print',
  async (event, page) => {
    const printerName = readPrefs().printerName
    const geometry = await probePrinter(printerName || null)
    return new Promise((resolve) => {
      const options = receiptPrintOptions(page, printerName, geometry?.papers)

      event.sender.print(options, (success, errorType) => {
        resolve(success ? { success: true } : { success: false, error: errorType })
      })
    })
  },
)

/* ------------------------------------------------------------------------- */

function createWindow() {
  const win = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1200,
    minHeight: 720,
    show: false,
    autoHideMenuBar: true,
    title: "Jasmine POS — Aesthetic Studio & Skin Clinic",
    backgroundColor: '#f8f5f3',
    icon: path.join(__dirname, '../build/icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  })

  win.once('ready-to-show', () => {
    win.maximize()
    win.show()
  })

  // Links (e.g. a branch's Google Maps URL) open in the real browser, never
  // inside the POS window.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//.test(url)) shell.openExternal(url)
    return { action: 'deny' }
  })

  if (app.isPackaged) {
    win.loadURL(`${APP_SCHEME}://${APP_HOST}/index.html`)
  } else {
    loadDevServer(win)
  }

  return win
}

/**
 * `npm run dev` starts Electron the moment Vite's port is listening, but
 * Vite's dependency pre-bundling is often still running then — the first
 * load can fetch a momentarily-invalid module and leave a blank window. Keep
 * reloading until React actually paints into #root (bounded retries).
 */
function loadDevServer(win) {
  const DEV_URL = 'http://localhost:5175'
  const MAX_ATTEMPTS = 15
  const RETRY_MS = 1500
  let attempts = 0
  let settled = false

  const load = () => {
    if (settled || attempts >= MAX_ATTEMPTS) return
    attempts += 1
    win.loadURL(DEV_URL).catch(() => setTimeout(load, RETRY_MS))
  }

  win.webContents.on('did-fail-load', (_event, errorCode) => {
    if (errorCode === -3) return // ERR_ABORTED — a superseded load, ignore
    setTimeout(load, RETRY_MS)
  })

  win.webContents.on('did-finish-load', () => {
    setTimeout(async () => {
      if (settled) return
      try {
        const painted = await win.webContents.executeJavaScript(
          "!!document.getElementById('root') && document.getElementById('root').childElementCount > 0",
          true,
        )
        if (painted) settled = true
        else load()
      } catch {
        load()
      }
    }, 1200)
  })

  win.webContents.on('console-message', (_e, level, message, line, sourceId) => {
    if (level >= 2) console.error(`[renderer] ${sourceId}:${line} — ${message}`)
  })

  load()
  win.webContents.openDevTools({ mode: 'detach' })
}

app.whenReady().then(() => {
  // Ask the receipt printer's driver how wide it prints now, so the answer
  // is ready (cached) before the first receipt — PowerShell's first start is slow.
  probePrinter(readPrefs().printerName || null)

  if (app.isPackaged) {
    // Serve dist/ under app://pos/…, refusing anything that would escape it.
    protocol.handle(APP_SCHEME, (request) => {
      const { pathname } = new URL(request.url)
      const filePath = path.normalize(path.join(DIST_DIR, decodeURIComponent(pathname)))
      if (!filePath.startsWith(DIST_DIR)) return new Response('Not found', { status: 404 })
      return net.fetch(pathToFileURL(filePath).toString())
    })
  }

  createWindow()

  // F11 — toggle full screen for a dedicated till display.
  globalShortcut.register('F11', () => {
    const win = BrowserWindow.getFocusedWindow()
    if (win) win.setFullScreen(!win.isFullScreen())
  })
  // Ctrl+Shift+Q — quit (handy when running full screen).
  globalShortcut.register('CommandOrControl+Shift+Q', () => app.quit())

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('will-quit', () => {
  globalShortcut.unregisterAll()
  store?.close()
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
