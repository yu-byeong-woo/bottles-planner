/// <reference types="vite/client" />

export interface ElectronAPI {
  isDesktop: boolean;
  getAppInfo: () => Promise<{ version: string; dataDir: string; platform: string }>;
  chooseDataDir: () => Promise<{ canceled: boolean; dataDir: string }>;
  openDataDir: () => Promise<string>;
  readJson: <T = unknown>(key: string) => Promise<T | null>;
  writeJson: (key: string, payload: unknown) => Promise<{ ok: boolean; path: string }>;
  openExternal: (url: string) => Promise<boolean>;
  openInAppBrowser: (url: string, title?: string) => Promise<boolean>;
  listSavedLogins: () => Promise<Array<{ siteKey: string; username: string }>>;
  saveLogin: (siteKey: string, username: string, password: string) => Promise<{ ok: boolean }>;
  deleteLogin: (siteKey: string) => Promise<{ ok: boolean }>;
  getLoginWithAuth: (siteKey: string) => Promise<{ username: string; password: string }>;
  checkUpdate: () => Promise<{
    hasUpdate: boolean;
    currentVersion: string;
    latestVersion?: string;
    releaseUrl?: string;
    dmgUrl?: string | null;
    dmgName?: string | null;
  }>;
  downloadAndOpenUpdate: (
    dmgUrl: string,
    dmgName?: string | null
  ) => Promise<{ ok: boolean; path: string }>;
  onDownloadProgress: (
    cb: (progress: { percent: number; received: number; total: number }) => void
  ) => () => void;
}

declare global {
  interface Window {
    electronAPI?: ElectronAPI;
  }
}
