export interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  first<T = Record<string, unknown>>(colName?: string): Promise<T | null>;
  run<T = unknown>(): Promise<{ success: boolean; results?: T[] }>;
  all<T = Record<string, unknown>>(): Promise<{ success: boolean; results: T[] }>;
}

export interface D1Database {
  prepare(query: string): D1PreparedStatement;
}

export interface SecurityEnv {
  DB?: D1Database;
  DEV_EMAIL_HASH?: string;
  DISCORD_WEBHOOK_URL?: string;
  SECURITY_WEBHOOK_URL?: string;
}

const rateBuckets = new Map<string, { count: number; resetAt: number }>();

const SUSPICIOUS_PATTERN =
  /(<\s*script|javascript:|onerror\s*=|onload\s*=|union\s+select|drop\s+table|\.\.\/|__proto__|constructor\.prototype)/i;

export function getClientMeta(request: Request): {
  ip: string;
  maskedIp: string;
  country: string;
  ua: string;
} {
  const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
  const parts = ip.split('.');
  const maskedIp = parts.length === 4 ? `${parts[0]}.${parts[1]}.*.*` : ip.slice(0, 12) + '***';
  const country = request.headers.get('CF-IPCountry') || 'UNKNOWN';
  const ua = (request.headers.get('User-Agent') || 'unknown').slice(0, 120);
  return { ip, maskedIp, country, ua };
}

export function checkRateLimit(key: string, limit: number, windowMs = 60_000): boolean {
  const now = Date.now();
  const entry = rateBuckets.get(key);
  if (!entry || now > entry.resetAt) {
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= limit) {
    return false;
  }
  entry.count += 1;
  return true;
}

export function hasSuspiciousPayload(raw: string): boolean {
  return SUSPICIOUS_PATTERN.test(raw);
}

export function isAllowedOrigin(request: Request): boolean {
  const origin = request.headers.get('Origin');
  if (!origin) return true; // same-origin non-CORS or server probe
  try {
    const reqUrl = new URL(request.url);
    const originUrl = new URL(origin);
    return originUrl.host === reqUrl.host;
  } catch {
    return false;
  }
}

export async function sha256Hex(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input.trim().toLowerCase());
  const hashBuf = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(hashBuf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function verifyDeveloperToken(
  request: Request,
  env: SecurityEnv
): Promise<{ ok: boolean; reason?: string }> {
  const expectedHash = (env.DEV_EMAIL_HASH || '').trim().toLowerCase();
  if (!expectedHash) {
    return { ok: false, reason: 'DEV_EMAIL_HASH 미설정' };
  }
  const auth = request.headers.get('Authorization') || '';
  if (!auth.startsWith('Bearer ')) {
    return { ok: false, reason: 'Bearer 토큰 누락' };
  }
  const token = auth.slice(7).trim();
  if (!token || token.length < 20) {
    return { ok: false, reason: '유효하지 않은 토큰 형식' };
  }

  try {
    const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) {
      return { ok: false, reason: `Google 토큰 검증 실패 (${res.status})` };
    }
    const profile = (await res.json()) as { email?: string; email_verified?: boolean };
    if (!profile.email || profile.email_verified === false) {
      return { ok: false, reason: '미인증 이메일' };
    }
    const hash = await sha256Hex(profile.email);
    if (hash !== expectedHash) {
      return { ok: false, reason: '개발자 해시 불일치' };
    }
    return { ok: true };
  } catch {
    return { ok: false, reason: 'Google 검증 요청 오류' };
  }
}

/**
 * 해킹·비정상 접근 시도 시 개발자 전용 Discord 채널로만 알림을 전송합니다.
 * SECURITY_WEBHOOK_URL은 Cloudflare Pages 비밀 환경변수에만 저장되어 외부에 노출되지 않습니다.
 */
export async function notifySecurityAlert(
  env: SecurityEnv,
  request: Request,
  title: string,
  detail: string
): Promise<void> {
  const webhook = env.SECURITY_WEBHOOK_URL || env.DISCORD_WEBHOOK_URL;
  if (!webhook) return;

  const meta = getClientMeta(request);
  const url = new URL(request.url);
  const content = [
    `🚨 **[Planner 보안 경보] ${title}**`,
    `- **경로:** \`${request.method} ${url.pathname}\``,
    `- **사유:** ${detail}`,
    `- **위치/IP:** ${meta.country} (\`${meta.maskedIp}\`)`,
    `- **시각:** ${new Date().toISOString()}`,
    `- **UA:** \`${meta.ua}\``,
  ].join('\n');

  try {
    await fetch(webhook, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content }),
    });
  } catch {
    // 알림 실패 시에도 차단 응답은 정상 반환
  }
}
