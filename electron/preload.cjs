const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  isDesktop: true,
  getAppInfo: () => ipcRenderer.invoke('planner:getAppInfo'),
  chooseDataDir: () => ipcRenderer.invoke('planner:chooseDataDir'),
  openDataDir: () => ipcRenderer.invoke('planner:openDataDir'),
  readJson: (key) => ipcRenderer.invoke('planner:readJson', key),
  writeJson: (key, payload) => ipcRenderer.invoke('planner:writeJson', key, payload),
  openExternal: (url) => ipcRenderer.invoke('planner:openExternal', url),
  openInAppBrowser: (url, title) => ipcRenderer.invoke('planner:openInAppBrowser', url, title),
  listSavedLogins: () => ipcRenderer.invoke('planner:listSavedLogins'),
  saveLogin: (siteKey, username, password) =>
    ipcRenderer.invoke('planner:saveLogin', siteKey, username, password),
  deleteLogin: (siteKey) => ipcRenderer.invoke('planner:deleteLogin', siteKey),
  getLoginWithAuth: (siteKey) => ipcRenderer.invoke('planner:getLoginWithAuth', siteKey),
  checkUpdate: () => ipcRenderer.invoke('planner:checkUpdate'),
  downloadAndOpenUpdate: (dmgUrl, dmgName) =>
    ipcRenderer.invoke('planner:downloadAndOpenUpdate', dmgUrl, dmgName),
  onDownloadProgress: (cb) => {
    const handler = (_event, payload) => cb(payload);
    ipcRenderer.on('planner:downloadProgress', handler);
    return () => ipcRenderer.removeListener('planner:downloadProgress', handler);
  },
});
