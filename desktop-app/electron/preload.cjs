const { contextBridge, ipcRenderer } = require('electron')

/**
 * The narrow bridge between the POS UI and the desktop shell (main.js).
 * Nothing else from Node/Electron is exposed to the page.
 *
 * - session: the signed-in branch admin's token, encrypted at rest by the OS
 * - prefs:   per-till preferences (receipt printer, Super Admin's branch)
 * - print / printers: silent receipt printing to the chosen printer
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
  printers: () => ipcRenderer.invoke('pos:printers:list'),
  print: () => ipcRenderer.invoke('pos:print'),
  appInfo: () => ipcRenderer.invoke('pos:app:info'),
})
