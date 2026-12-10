import { SecurityEnv, sha256Hex } from './security';

export const SESSION_COOKIE_NAME = 'planner_session';
export const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30일
const PBKDF2_ITERATIONS = 100_000;

export interface SessionUser {
  id: string;
  idHash: string;
  email: string;
  name: string;
  isDeveloper: boolean;
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function hexToBytes(hex: string): Uint8Array {
  const clean = hex.trim();
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i += 1) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function timingSafeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export function generateSaltHex(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return bytesToHex(bytes);
}

export function generateSessionToken(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return bytesToHex(bytes);
}

export async function hashPassword(password: string, saltHex: string): Promise<string> {
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const derived = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: hexToBytes(saltHex),
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    keyMaterial,
    256
  );
  return bytesToHex(new Uint8Array(derived));
}

export async function verifyPassword(
  password: string,
  saltHex: string,
  expectedHash: string
): Promise<boolean> {
  const actual = await hashPassword(password, saltHex);
  return timingSafeEqualHex(actual, expectedHash);
}

export function parseCookie(request: Request, name: string): string | null {
  const header = request.headers.get('Cookie');
  if (!header) return null;
  const parts = header.split(';');
  for (const part of parts) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    if (k === name) {
      return decodeURIComponent(part.slice(idx + 1).trim());
    }
  }
  return null;
}

export function buildSessionCookie(request: Request, token: string, maxAgeSec: number): string {
  const isHttps = new URL(request.url).protocol === 'https:';
  const attrs = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'HttpOnly',
    'Path=/',
    'SameSite=Lax',
    `Max-Age=${maxAgeSec}`,
  ];
  if (isHttps) {
    attrs.push('Secure');
  }
  return attrs.join('; ');
}

export async function createSession(
  request: Request,
  env: SecurityEnv,
  userId: string
): Promise<string> {
  if (!env.DB) {
    throw new Error('Cloudflare D1 데이터베이스(DB)가 바인딩되지 않았습니다.');
  }
  const token = generateSessionToken();
  const tokenHash = await sha256Hex(token);
  const now = Date.now();
  const expiresAt = now + SESSION_TTL_MS;

  await env.DB.prepare(
    'INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)'
  )
    .bind(tokenHash, userId, expiresAt, now)
    .run();

  return buildSessionCookie(request, token, Math.floor(SESSION_TTL_MS / 1000));
}

export async function deleteSession(request: Request, env: SecurityEnv): Promise<string> {
  const token = parseCookie(request, SESSION_COOKIE_NAME);
  if (token && env.DB) {
    const tokenHash = await sha256Hex(token);
    await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(tokenHash).run();
  }
  return buildSessionCookie(request, '', 0);
}

export async function isEmailDeveloper(email: string, env: SecurityEnv): Promise<boolean> {
  const target = (env.DEV_EMAIL_HASH || '').trim().toLowerCase().split(/\s+/)[0];
  if (!target || target.length !== 64) return false;
  const emailHash = await sha256Hex(email);
  return emailHash === target;
}

export async function getSessionUser(
  request: Request,
  env: SecurityEnv
): Promise<SessionUser | null> {
  if (!env.DB) return null;
  const token = parseCookie(request, SESSION_COOKIE_NAME);
  if (!token || token.length < 32) return null;

  const tokenHash = await sha256Hex(token);
  const row = await env.DB.prepare(
    `SELECT u.id, u.email, u.name, s.expires_at
     FROM sessions s
     JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = ?`
  )
    .bind(tokenHash)
    .first<{ id: string; email: string; name: string; expires_at: number }>();

  if (!row) return null;
  if (row.expires_at <= Date.now()) {
    await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(tokenHash).run();
    return null;
  }

  const [idHash, isDeveloper] = await Promise.all([
    sha256Hex(row.id),
    isEmailDeveloper(row.email, env),
  ]);

  return {
    id: row.id,
    idHash,
    email: row.email,
    name: row.name,
    isDeveloper,
  };
}
