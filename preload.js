const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('meter', {
  onUsage: (callback) => ipcRenderer.on('usage', (_event, usage) => callback(usage)),
  setHeight: (height) => ipcRenderer.send('height', height),
});
