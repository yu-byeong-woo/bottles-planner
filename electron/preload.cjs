const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  isDesktop: true,
  getAppInfo: () => ipcRenderer.invoke('planner:getAppInfo'),
  chooseDataDir: () => ipcRenderer.invoke('planner:chooseDataDir'),
  openDataDir: () => ipcRenderer.invoke('planner:openDataDir'),
  readJson: (key) => ipcRenderer.invoke('planner:readJson', key),
  writeJson: (key, payload) => ipcRenderer.invoke('planner:writeJson', key, payload),
  openExternal: (url) => ipcRenderer.invoke('planner:openExternal', url),
  checkUpdate: () => ipcRenderer.invoke('planner:checkUpdate'),
});
