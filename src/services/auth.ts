import { AuthUser } from '../types/schema';
import { sha256Hex } from './crypto';

/**
 * Access Token은 보안 원칙에 따라 localStorage/sessionStorage에 절대 저장하지 않고
 * 오직 JS 메모리 변수에만 임시 보관합니다.
 */
let memoryAccessToken: string | null = null;
let tokenExpiresAt = 0;

declare global {
  interface Window {
    google?: {
      accounts?: {
        oauth2?: {
          initTokenClient: (config: {
            client_id: string;
            scope: string;
            callback: (resp: { access_token?: string; expires_in?: number; error?: string }) => void;
          }) => { requestAccessToken: (opts?: { prompt?: string }) => void };
          revoke: (token: string, done: () => void) => void;
        };
      };
    };
  }
}

const SCOPES = [
  'https://www.googleapis.com/auth/drive.appdata',
  'openid',
  'email',
  'profile',
].join(' ');

export function getAccessToken(): string | null {
  if (!memoryAccessToken || Date.now() >= tokenExpiresAt) {
    memoryAccessToken = null;
    return null;
  }
  return memoryAccessToken;
}

export function isGoogleConfigured(): boolean {
  const cid = import.meta.env.VITE_GOOGLE_CLIENT_ID;
  return Boolean(cid && !cid.includes('your-google-client-id'));
}

export async function isDeveloperEmail(email: string): Promise<boolean> {
  const targetHash = (import.meta.env.VITE_DEV_EMAIL_HASH || '').trim().toLowerCase();
  if (!targetHash) return false;
  const emailHash = await sha256Hex(email.trim().toLowerCase());
  return emailHash === targetHash;
}

export function signInWithGoogle(): Promise<AuthUser> {
  return new Promise((resolve, reject) => {
    const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;
    if (!clientId || clientId.includes('your-google-client-id')) {
      reject(new Error('VITE_GOOGLE_CLIENT_ID가 설정되지 않았습니다. (.env 파일을 확인해 주세요)'));
      return;
    }
    const oauth2 = window.google?.accounts?.oauth2;
    if (!oauth2) {
      reject(new Error('Google 로그인 스크립트가 아직 로드되지 않았습니다. 잠시 후 다시 시도해 주세요.'));
      return;
    }

    const client = oauth2.initTokenClient({
      client_id: clientId,
      scope: SCOPES,
      callback: async (resp) => {
        if (resp.error || !resp.access_token) {
          reject(new Error(resp.error || 'Google 로그인에 실패했습니다.'));
          return;
        }
        memoryAccessToken = resp.access_token;
        tokenExpiresAt = Date.now() + ((resp.expires_in || 3600) - 60) * 1000;

        try {
          const infoRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
            headers: { Authorization: `Bearer ${memoryAccessToken}` },
          });
          if (!infoRes.ok) throw new Error('사용자 프로필을 불러오지 못했습니다.');
          const info = (await infoRes.json()) as {
            sub: string;
            name?: string;
            email?: string;
            picture?: string;
          };
          const email = info.email || '';
          const [idHash, isDeveloper] = await Promise.all([
            sha256Hex(info.sub || email),
            isDeveloperEmail(email),
          ]);

          resolve({
            idHash,
            name: info.name || email.split('@')[0] || '사용자',
            email,
            picture: info.picture,
            isDeveloper,
            mode: 'google',
          });
        } catch (err) {
          reject(err);
        }
      },
    });

    client.requestAccessToken({ prompt: 'consent' });
  });
}

export async function fetchCurrentUser(): Promise<AuthUser | null> {
  try {
    const res = await fetch('/api/auth/me', { credentials: 'same-origin' });
    if (!res.ok) return null;
    const data = (await res.json()) as { user?: AuthUser | null };
    return data.user || null;
  } catch {
    return null;
  }
}

export async function registerWithEmail(
  email: string,
  password: string,
  name: string
): Promise<AuthUser> {
  const res = await fetch('/api/auth/register', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password, name }),
  });
  const data = (await res.json().catch(() => ({}))) as { user?: AuthUser; error?: string };
  if (!res.ok || !data.user) {
    throw new Error(data.error || `회원가입 실패 (${res.status})`);
  }
  return data.user;
}

export async function loginWithEmail(email: string, password: string): Promise<AuthUser> {
  const res = await fetch('/api/auth/login', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const data = (await res.json().catch(() => ({}))) as { user?: AuthUser; error?: string };
  if (!res.ok || !data.user) {
    throw new Error(data.error || `로그인 실패 (${res.status})`);
  }
  return data.user;
}

export async function logoutSession(): Promise<void> {
  try {
    await fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin' });
  } catch {
    // ignore network error on logout
  }
}

export function signOutGoogle(): Promise<void> {
  return new Promise((resolve) => {
    const token = memoryAccessToken;
    memoryAccessToken = null;
    tokenExpiresAt = 0;
    if (token && window.google?.accounts?.oauth2) {
      window.google.accounts.oauth2.revoke(token, () => resolve());
    } else {
      resolve();
    }
  });
}
