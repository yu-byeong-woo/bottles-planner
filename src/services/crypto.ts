/**
 * Web Crypto API 기반 보안 유틸리티
 * - 사용자 고유 ID(sub) 및 개발자 이메일은 평문 대신 SHA-256 해시로 비교/보관
 * - 로컬 잠금 비밀번호(PIN)는 PBKDF2(120,000회, Salt)로 해시/검증
 * - 로컬 캐시 및 암호화 백업은 AES-GCM(256-bit)으로 암호화
 */

const enc = new TextEncoder();
const dec = new TextDecoder();

const toBase64 = (buf: ArrayBuffer | Uint8Array): string => {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
};

const fromBase64 = (b64: string): Uint8Array<ArrayBuffer> => {
  const bin = atob(b64);
  const bytes = new Uint8Array(new ArrayBuffer(bin.length));
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
};

export async function sha256Hex(input: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', enc.encode(input));
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function hashPassword(
  password: string,
  saltB64?: string
): Promise<{ hash: string; salt: string }> {
  const salt = saltB64
    ? fromBase64(saltB64)
    : crypto.getRandomValues(new Uint8Array(new ArrayBuffer(16)));

  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    enc.encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );

  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations: 120_000, hash: 'SHA-256' },
    keyMaterial,
    256
  );

  return { hash: toBase64(bits), salt: toBase64(salt) };
}

export async function verifyPassword(
  password: string,
  saltB64: string,
  expectedHash: string
): Promise<boolean> {
  const { hash } = await hashPassword(password, saltB64);
  if (hash.length !== expectedHash.length) return false;
  let diff = 0;
  for (let i = 0; i < hash.length; i++) {
    diff |= hash.charCodeAt(i) ^ expectedHash.charCodeAt(i);
  }
  return diff === 0;
}

export interface EncryptedPayload {
  v: 1;
  alg: 'AES-GCM';
  salt: string;
  iv: string;
  ct: string;
}

async function deriveAesKey(secret: string, salt: Uint8Array<ArrayBuffer>): Promise<CryptoKey> {
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    'PBKDF2',
    false,
    ['deriveKey']
  );
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations: 120_000, hash: 'SHA-256' },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function encryptJson(data: unknown, secret: string): Promise<EncryptedPayload> {
  const salt = crypto.getRandomValues(new Uint8Array(new ArrayBuffer(16)));
  const iv = crypto.getRandomValues(new Uint8Array(new ArrayBuffer(12)));
  const key = await deriveAesKey(secret, salt);
  const ct = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    enc.encode(JSON.stringify(data))
  );
  return {
    v: 1,
    alg: 'AES-GCM',
    salt: toBase64(salt),
    iv: toBase64(iv),
    ct: toBase64(ct),
  };
}

export async function decryptJson<T>(payload: EncryptedPayload, secret: string): Promise<T> {
  const salt = fromBase64(payload.salt);
  const iv = fromBase64(payload.iv);
  const ct = fromBase64(payload.ct);
  const key = await deriveAesKey(secret, salt);
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, ct);
  return safeJsonParse<T>(dec.decode(plain));
}

/**
 * Prototype Pollution 방지를 위한 안전한 JSON 파서
 */
export function safeJsonParse<T>(raw: string): T {
  return JSON.parse(raw, (key, value) => {
    if (key === '__proto__' || key === 'constructor' || key === 'prototype') {
      return undefined;
    }
    return value;
  }) as T;
}
