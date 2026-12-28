'use strict';
// ᓚᘏᗢ huella de MIGUEL CODE · Emil · Miguel Ángel Rincón León · @mianrile · the empire
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('W', {
  onJob: fn => ipcRenderer.on('w-job', (_e, id, kind, payload) => fn(id, kind, payload)),
  done: (id, err, data) => ipcRenderer.send('w-done', id, err, data),
  progress: (id, i, n) => ipcRenderer.send('w-progress', id, i, n),
});
