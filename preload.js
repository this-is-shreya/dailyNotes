const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('api', {
  load: () => ipcRenderer.invoke('load'),
  save: db => ipcRenderer.send('save', db),
  shortcut: k => ipcRenderer.invoke('shortcut', k),
  onShow: fn => ipcRenderer.on('show', (_, db) => fn(db)),
  onAction: fn => { const h = (_, a) => fn(a); ipcRenderer.on('action', h); return () => ipcRenderer.removeListener('action', h); },
  act: a => ipcRenderer.send('quick-action', a),
  path: () => ipcRenderer.invoke('path'),
  reveal: () => ipcRenderer.send('reveal')
});
