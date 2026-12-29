const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('meter', {
  onUsage: (callback) => ipcRenderer.on('usage', (_event, usage) => callback(usage)),
  onOpen: (callback) => ipcRenderer.on('open', (_event, open) => callback(open)),
  setHeight: (height) => ipcRenderer.send('height', height),
});
