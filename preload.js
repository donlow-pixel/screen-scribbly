const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  captureMouse: () => ipcRenderer.send('capture-mouse'),
  ignoreMouse: () => ipcRenderer.send('ignore-mouse'),
  quit: () => ipcRenderer.send('quit'),
});
