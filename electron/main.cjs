const { app, BrowserWindow, dialog, ipcMain, shell } = require('electron');
const fs = require('node:fs');
const path = require('node:path');

const SAFE_KEY_RE = /^[a-zA-Z0-9._-]{1,80}\.json$/;
const GITHUB_REPO = 'yu-byeong-woo/bottles-planner';

function getSettingsPath() {
  return path.join(app.getPath('userData'), 'planner-settings.json');
}

function getDataDir() {
  const settingsPath = getSettingsPath();
  try {
    if (fs.existsSync(settingsPath)) {
      const parsed = JSON.parse(fs.readFileSync(settingsPath, 'utf8'));
      if (parsed.dataDir && typeof parsed.dataDir === 'string') {
        fs.mkdirSync(parsed.dataDir, { recursive: true });
        return parsed.dataDir;
      }
    }
  } catch {
    // ignore corrupted settings file
  }
  const fallbackDir = path.join(app.getPath('documents'), 'Planner');
  fs.mkdirSync(fallbackDir, { recursive: true });
  return fallbackDir;
}

function setDataDir(dirPath) {
  fs.mkdirSync(dirPath, { recursive: true });
  fs.writeFileSync(getSettingsPath(), JSON.stringify({ dataDir: dirPath }, null, 2), 'utf8');
}

function compareSemver(a, b) {
  const pa = a.replace(/^v/, '').split('.').map((n) => parseInt(n, 10) || 0);
  const pb = b.replace(/^v/, '').split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < 3; i += 1) {
    if ((pa[i] || 0) > (pb[i] || 0)) return 1;
    if ((pa[i] || 0) < (pb[i] || 0)) return -1;
  }
  return 0;
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 840,
    minWidth: 900,
    minHeight: 620,
    title: 'Planner',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      webviewTag: true,
    },
  });

  if (process.env.ELECTRON_DEV === '1') {
    win.loadURL('http://localhost:5173');
  } else {
    win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }

  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://') || url.startsWith('http://')) {
      shell.openExternal(url);
    }
    return { action: 'deny' };
  });
}

app.on('web-contents-created', (_event, contents) => {
  if (contents.getType() === 'webview') {
    const cleanUa = contents.getUserAgent().replace(/\s*Electron\/[^\s]+/g, '');
    contents.setUserAgent(cleanUa);
    contents.setWindowOpenHandler(({ url }) => {
      if (url.startsWith('https://') || url.startsWith('http://')) {
        contents.loadURL(url);
      }
      return { action: 'deny' };
    });
  }
});

app.whenReady().then(() => {
  ipcMain.handle('planner:getAppInfo', () => ({
    version: app.getVersion(),
    dataDir: getDataDir(),
    platform: process.platform,
  }));

  ipcMain.handle('planner:chooseDataDir', async () => {
    const res = await dialog.showOpenDialog({
      title: '플래너 데이터 저장 폴더 선택',
      defaultPath: getDataDir(),
      properties: ['openDirectory', 'createDirectory'],
    });
    if (res.canceled || !res.filePaths[0]) {
      return { canceled: true, dataDir: getDataDir() };
    }
    setDataDir(res.filePaths[0]);
    return { canceled: false, dataDir: res.filePaths[0] };
  });

  ipcMain.handle('planner:readJson', (_event, key) => {
    if (!SAFE_KEY_RE.test(String(key || ''))) {
      throw new Error('잘못된 파일 이름입니다.');
    }
    const target = path.join(getDataDir(), key);
    if (!fs.existsSync(target)) return null;
    return JSON.parse(fs.readFileSync(target, 'utf8'));
  });

  ipcMain.handle('planner:writeJson', (_event, key, payload) => {
    if (!SAFE_KEY_RE.test(String(key || ''))) {
      throw new Error('잘못된 파일 이름입니다.');
    }
    const target = path.join(getDataDir(), key);
    fs.writeFileSync(target, JSON.stringify(payload, null, 2), 'utf8');
    return { ok: true, path: target };
  });

  ipcMain.handle('planner:openDataDir', () => {
    return shell.openPath(getDataDir());
  });

  ipcMain.handle('planner:openExternal', (_event, url) => {
    if (typeof url === 'string' && (url.startsWith('https://') || url.startsWith('http://'))) {
      return shell.openExternal(url);
    }
    return false;
  });

  ipcMain.handle('planner:openInAppBrowser', (_event, url, title) => {
    if (typeof url !== 'string' || (!url.startsWith('https://') && !url.startsWith('http://'))) {
      return false;
    }
    const child = new BrowserWindow({
      width: 1180,
      height: 800,
      minWidth: 640,
      minHeight: 480,
      title: typeof title === 'string' && title ? `Planner — ${title}` : 'Planner',
      webPreferences: {
        partition: 'persist:planner-web',
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
      },
    });
    const cleanUa = child.webContents.getUserAgent().replace(/\s*Electron\/[^\s]+/g, '');
    child.webContents.setUserAgent(cleanUa);
    child.loadURL(url);
    return true;
  });

  ipcMain.handle('planner:checkUpdate', async () => {
    const currentVersion = app.getVersion();
    try {
      const res = await fetch(`https://api.github.com/repos/${GITHUB_REPO}/releases/latest`, {
        headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'Planner-Desktop' },
      });
      if (!res.ok) return { hasUpdate: false, currentVersion };
      const data = await res.json();
      const latestVersion = String(data.tag_name || '').replace(/^v/, '');
      if (!latestVersion) return { hasUpdate: false, currentVersion };
      const assets = Array.isArray(data.assets) ? data.assets : [];
      const dmgAsset =
        assets.find((a) => typeof a.name === 'string' && a.name.endsWith('-arm64.dmg')) ||
        assets.find((a) => typeof a.name === 'string' && a.name.endsWith('.dmg'));
      return {
        hasUpdate: compareSemver(latestVersion, currentVersion) > 0,
        currentVersion,
        latestVersion,
        releaseUrl: data.html_url || `https://github.com/${GITHUB_REPO}/releases/latest`,
        dmgUrl: dmgAsset?.browser_download_url || null,
        dmgName: dmgAsset?.name || null,
      };
    } catch {
      return { hasUpdate: false, currentVersion };
    }
  });

  ipcMain.handle('planner:downloadAndOpenUpdate', async (event, dmgUrl, dmgName) => {
    if (
      typeof dmgUrl !== 'string' ||
      (!dmgUrl.startsWith('https://github.com/') &&
        !dmgUrl.startsWith('https://objects.githubusercontent.com/'))
    ) {
      throw new Error('허용되지 않은 다운로드 URL입니다.');
    }
    const safeName = path.basename(String(dmgName || 'Planner-update.dmg')).replace(/[^a-zA-Z0-9._-]/g, '_');
    const destPath = path.join(app.getPath('downloads'), safeName);

    const res = await fetch(dmgUrl, {
      headers: { 'User-Agent': 'Planner-Desktop' },
      redirect: 'follow',
    });
    if (!res.ok || !res.body) {
      throw new Error(`다운로드 실패 (${res.status})`);
    }

    const total = Number(res.headers.get('content-length') || 0);
    let received = 0;
    const reader = res.body.getReader();
    const chunks = [];

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      received += value.byteLength;
      const percent = total > 0 ? Math.min(100, Math.round((received / total) * 100)) : 0;
      event.sender.send('planner:downloadProgress', { percent, received, total });
    }

    const buffer = Buffer.concat(chunks.map((c) => Buffer.from(c)));
    fs.writeFileSync(destPath, buffer);
    await shell.openPath(destPath);
    return { ok: true, path: destPath };
  });

  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
