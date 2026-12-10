import { createSession, isEmailDeveloper, verifyPassword } from '../../_lib/auth';
import {
  SecurityEnv,
  checkRateLimit,
  getClientMeta,
  hasSuspiciousPayload,
  isAllowedOrigin,
  notifySecurityAlert,
  sha256Hex,
} from '../../_lib/security';

interface LoginPayload {
  email?: string;
  password?: string;
}

export const onRequestPost = async (context: {
  request: Request;
  env: SecurityEnv;
}): Promise<Response> => {
  const { request, env } = context;
  const meta = getClientMeta(request);

  if (!isAllowedOrigin(request)) {
    await notifySecurityAlert(env, request, '로그인 비정상 Origin 차단', 'Origin 불일치');
    return Response.json({ error: 'Forbidden origin' }, { status: 403 });
  }

  if (!checkRateLimit(`login:${meta.ip}`, 10, 60_000)) {
    await notifySecurityAlert(env, request, '로그인 과다 시도(Rate Limit)', '분당 10회 초과');
    return Response.json({ error: '로그인 시도가 너무 많습니다. 1분 후 다시 시도해 주세요.' }, { status: 429 });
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
    await notifySecurityAlert(env, request, '로그인 의심 입력 차단', 'XSS/SQLi 패턴 탐지');
    return Response.json({ error: '허용되지 않는 입력입니다.' }, { status: 403 });
  }

  let body: LoginPayload;
  try {
    body = JSON.parse(rawText) as LoginPayload;
  } catch {
    return Response.json({ error: '잘못된 요청 형식입니다.' }, { status: 400 });
  }

  const email = (body.email || '').trim().toLowerCase();
  const password = body.password || '';
  if (!email || !password) {
    return Response.json({ error: '이메일과 비밀번호를 입력해 주세요.' }, { status: 400 });
  }

  const user = await env.DB.prepare(
    'SELECT id, email, name, password_hash, salt FROM users WHERE email = ?'
  )
    .bind(email)
    .first<{ id: string; email: string; name: string; password_hash: string; salt: string }>();

  if (!user) {
    return Response.json({ error: '이메일 또는 비밀번호가 올바르지 않습니다.' }, { status: 401 });
  }

  const ok = await verifyPassword(password, user.salt, user.password_hash);
  if (!ok) {
    return Response.json({ error: '이메일 또는 비밀번호가 올바르지 않습니다.' }, { status: 401 });
  }

  const [cookie, idHash, isDeveloper] = await Promise.all([
    createSession(request, env, user.id),
    sha256Hex(user.id),
    isEmailDeveloper(user.email, env),
  ]);

  return Response.json(
    {
      user: {
        idHash,
        name: user.name,
        email: user.email,
        isDeveloper,
        mode: 'cloud',
      },
    },
    {
      status: 200,
      headers: {
        'Set-Cookie': cookie,
      },
    }
  );
};
