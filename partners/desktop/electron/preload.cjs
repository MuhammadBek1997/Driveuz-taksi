const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('partnerDesktop', {
  notify: (title, body) => ipcRenderer.send('notify', title, body),
})
