const { contextBridge, ipcRenderer } = require('electron')

/**
 * The narrow bridge between the POS UI and the desktop shell (main.js).
 * Nothing else from Node/Electron is exposed to the page.
 *
 * - session: the signed-in branch admin's token, encrypted at rest by the OS
 * - prefs:   per-till preferences (receipt printer, Super Admin's branch)
 * - print / printers: silent receipt printing to the chosen printer
 * - store / outbox: the durable local store (tabs, counter, transactions to sync)
 * - deviceId: this computer's till id (its counter on the server)
 */
contextBridge.exposeInMainWorld('pos', {
  session: {
    get: () => ipcRenderer.invoke('pos:session:get'),
    set: (value) => ipcRenderer.invoke('pos:session:set', value),
    clear: () => ipcRenderer.invoke('pos:session:clear'),
  },
  prefs: {
    get: () => ipcRenderer.invoke('pos:prefs:get'),
    set: (patch) => ipcRenderer.invoke('pos:prefs:set', patch),
  },
  store: {
    get: (scope, key) => ipcRenderer.invoke('pos:store:get', scope, key),
    set: (scope, key, value) => ipcRenderer.invoke('pos:store:set', scope, key, value),
    delete: (scope, key) => ipcRenderer.invoke('pos:store:delete', scope, key),
  },
  outbox: {
    add: (scope, entry) => ipcRenderer.invoke('pos:outbox:add', scope, entry),
    list: (scope) => ipcRenderer.invoke('pos:outbox:list', scope),
    update: (scope, id, patch) => ipcRenderer.invoke('pos:outbox:update', scope, id, patch),
    waiting: () => ipcRenderer.invoke('pos:outbox:waiting'),
  },
  deviceId: () => ipcRenderer.invoke('pos:device:id'),
  printers: () => ipcRenderer.invoke('pos:printers:list'),
  print: (page) => ipcRenderer.invoke('pos:print', page),
  printerGeometry: (name) => ipcRenderer.invoke('pos:printer:geometry', name),
  appInfo: () => ipcRenderer.invoke('pos:app:info'),
})
