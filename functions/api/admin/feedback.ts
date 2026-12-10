import { getSessionUser } from '../../_lib/auth';
import {
  SecurityEnv,
  checkRateLimit,
  getClientMeta,
  isAllowedOrigin,
  notifySecurityAlert,
  verifyDeveloperToken,
} from '../../_lib/security';

export const onRequestGet = async (context: {
  request: Request;
  env: SecurityEnv;
}): Promise<Response> => {
  const { request, env } = context;
  const meta = getClientMeta(request);

  if (!isAllowedOrigin(request)) {
    await notifySecurityAlert(env, request, '관리자 API 비정상 Origin 차단', 'Origin 불일치');
    return Response.json({ error: 'Forbidden' }, { status: 403 });
  }

  if (!checkRateLimit(`admin:${meta.ip}`, 20, 60_000)) {
    await notifySecurityAlert(env, request, '관리자 API 과다 요청 차단', '분당 20회 초과');
    return Response.json({ error: 'Too many requests' }, { status: 429 });
  }

  const sessionUser = await getSessionUser(request, env);
  let authorized = Boolean(sessionUser?.isDeveloper);
  let failReason = sessionUser ? '개발자 권한 없음' : '세션 없음';

  if (!authorized && request.headers.get('Authorization')) {
    const tokenAuth = await verifyDeveloperToken(request, env);
    authorized = tokenAuth.ok;
    failReason = tokenAuth.reason || failReason;
  }

  if (!authorized) {
    await notifySecurityAlert(env, request, '비인가 관리자 콘솔 접근 시도', failReason);
    return Response.json({ error: 'Unauthorized' }, { status: 403 });
  }

  if (!env.DB) {
    return Response.json([], { status: 200 });
  }

  const res = await env.DB.prepare(
    'SELECT id, category, message, status, author_label AS authorLabel, created_at AS createdAt FROM feedbacks ORDER BY created_at DESC LIMIT 200'
  ).all();

  return Response.json(res.results || [], { status: 200 });
};
