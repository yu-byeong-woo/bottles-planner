import {
  createSession,
  generateSaltHex,
  hashPassword,
  isEmailDeveloper,
} from '../../_lib/auth';
import {
  SecurityEnv,
  checkRateLimit,
  getClientMeta,
  hasSuspiciousPayload,
  isAllowedOrigin,
  notifySecurityAlert,
  sha256Hex,
} from '../../_lib/security';

interface RegisterPayload {
  email?: string;
  password?: string;
  name?: string;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const onRequestPost = async (context: {
  request: Request;
  env: SecurityEnv;
}): Promise<Response> => {
  const { request, env } = context;
  const meta = getClientMeta(request);

  if (!isAllowedOrigin(request)) {
    await notifySecurityAlert(env, request, '회원가입 비정상 Origin 차단', 'Origin 불일치');
    return Response.json({ error: 'Forbidden origin' }, { status: 403 });
  }

  if (!checkRateLimit(`reg:${meta.ip}`, 5, 60_000)) {
    await notifySecurityAlert(env, request, '회원가입 과다 요청(Rate Limit)', '분당 5회 초과');
    return Response.json({ error: '잠시 후 다시 시도해 주세요.' }, { status: 429 });
  }

  if (!env.DB) {
    return Response.json(
      { error: 'Cloudflare D1 데이터베이스(DB)가 아직 연결되지 않았습니다.' },
      { status: 503 }
    );
  }

  const rawText = await request.text();
  if (rawText.length > 2048) {
    return Response.json({ error: '요청 크기가 너무 큽니다.' }, { status: 413 });
  }
  if (hasSuspiciousPayload(rawText)) {
    await notifySecurityAlert(env, request, '회원가입 의심 입력 차단', 'XSS/SQLi 패턴 탐지');
    return Response.json({ error: '허용되지 않는 입력입니다.' }, { status: 403 });
  }

  let body: RegisterPayload;
  try {
    body = JSON.parse(rawText) as RegisterPayload;
  } catch {
    return Response.json({ error: '잘못된 요청 형식입니다.' }, { status: 400 });
  }

  const email = (body.email || '').trim().toLowerCase();
  const password = body.password || '';
  const name = (body.name || email.split('@')[0] || '사용자').trim().slice(0, 30);

  if (!EMAIL_RE.test(email)) {
    return Response.json({ error: '올바른 이메일 주소를 입력해 주세요.' }, { status: 400 });
  }
  if (password.length < 8 || password.length > 128) {
    return Response.json({ error: '비밀번호는 8자 이상이어야 합니다.' }, { status: 400 });
  }

  const existing = await env.DB.prepare('SELECT id FROM users WHERE email = ?')
    .bind(email)
    .first<{ id: string }>();
  if (existing) {
    return Response.json({ error: '이미 가입된 이메일입니다.' }, { status: 409 });
  }

  const userId = crypto.randomUUID();
  const salt = generateSaltHex();
  const passwordHash = await hashPassword(password, salt);
  const now = Date.now();

  await env.DB.prepare(
    'INSERT INTO users (id, email, name, password_hash, salt, created_at) VALUES (?, ?, ?, ?, ?, ?)'
  )
    .bind(userId, email, name, passwordHash, salt, now)
    .run();

  const [cookie, idHash, isDeveloper] = await Promise.all([
    createSession(request, env, userId),
    sha256Hex(userId),
    isEmailDeveloper(email, env),
  ]);

  return Response.json(
    {
      user: {
        idHash,
        name,
        email,
        isDeveloper,
        mode: 'cloud',
      },
    },
    {
      status: 201,
      headers: {
        'Set-Cookie': cookie,
      },
    }
  );
};
