import { getSessionUser } from '../../_lib/auth';
import {
  SecurityEnv,
  checkRateLimit,
  getClientMeta,
  isAllowedOrigin,
  notifySecurityAlert,
} from '../../_lib/security';

export const onRequestGet = async (context: {
  request: Request;
  env: SecurityEnv;
}): Promise<Response> => {
  const { request, env } = context;
  const meta = getClientMeta(request);

  if (!isAllowedOrigin(request)) {
    await notifySecurityAlert(env, request, '개발자 통계 API 비정상 Origin 차단', 'Origin 불일치');
    return Response.json({ error: 'Forbidden' }, { status: 403 });
  }

  if (!checkRateLimit(`admin-stats:${meta.ip}`, 30, 60_000)) {
    return Response.json({ error: 'Too many requests' }, { status: 429 });
  }

  const sessionUser = await getSessionUser(request, env);
  if (!sessionUser?.isDeveloper) {
    await notifySecurityAlert(
      env,
      request,
      '비인가 개발자 통계 API 접근 시도',
      sessionUser ? '일반 사용자 접근 차단' : '미인증 접근 차단'
    );
    return Response.json({ error: 'Forbidden' }, { status: 403 });
  }

  if (!env.DB) {
    return Response.json({ error: 'D1 not bound' }, { status: 503 });
  }

  const now = Date.now();
  const kstOffsetMs = 9 * 60 * 60 * 1000;
  const kstNow = new Date(now + kstOffsetMs);
  const startOfTodayKst =
    Date.UTC(kstNow.getUTCFullYear(), kstNow.getUTCMonth(), kstNow.getUTCDate()) - kstOffsetMs;

  const [usersRow, todayUsersRow, sessionsRow, docsRow, fbRow] = await Promise.all([
    env.DB.prepare('SELECT COUNT(*) AS cnt FROM users').first<{ cnt: number }>(),
    env.DB.prepare('SELECT COUNT(*) AS cnt FROM users WHERE created_at >= ?')
      .bind(startOfTodayKst)
      .first<{ cnt: number }>(),
    env.DB.prepare('SELECT COUNT(*) AS cnt FROM sessions WHERE expires_at > ?')
      .bind(now)
      .first<{ cnt: number }>(),
    env.DB.prepare('SELECT COUNT(*) AS cnt, COALESCE(SUM(size), 0) AS bytes FROM user_documents').first<{
      cnt: number;
      bytes: number;
    }>(),
    env.DB.prepare('SELECT COUNT(*) AS cnt FROM feedbacks').first<{ cnt: number }>(),
  ]);

  return Response.json(
    {
      totalUsers: usersRow?.cnt ?? 0,
      todaySignups: todayUsersRow?.cnt ?? 0,
      activeSessions: sessionsRow?.cnt ?? 0,
      totalDocuments: docsRow?.cnt ?? 0,
      totalBytes: docsRow?.bytes ?? 0,
      totalFeedbacks: fbRow?.cnt ?? 0,
    },
    { status: 200 }
  );
};
