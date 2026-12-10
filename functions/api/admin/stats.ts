import { getSessionUser } from '../../_lib/auth';
import {
  SecurityEnv,
  checkRateLimit,
  getClientMeta,
  isAllowedOrigin,
  notifySecurityAlert,
} from '../../_lib/security';

function maskEmail(email: string): string {
  const [local, domain] = email.split('@');
  if (!domain) return '***';
  const head = local.slice(0, Math.min(2, local.length));
  return `${head}${'*'.repeat(Math.max(2, local.length - head.length))}@${domain}`;
}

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
  const sevenDaysAgo = now - 7 * 24 * 60 * 60 * 1000;
  const oneDayAgo = now - 24 * 60 * 60 * 1000;

  const [
    usersRow,
    todayUsersRow,
    weekUsersRow,
    sessionsRow,
    dauRow,
    docsRow,
    fbRow,
    recentUsersRes,
    docRowsRes,
    recentFbRes,
  ] = await Promise.all([
    env.DB.prepare('SELECT COUNT(*) AS cnt FROM users').first<{ cnt: number }>(),
    env.DB.prepare('SELECT COUNT(*) AS cnt FROM users WHERE created_at >= ?')
      .bind(startOfTodayKst)
      .first<{ cnt: number }>(),
    env.DB.prepare('SELECT COUNT(*) AS cnt FROM users WHERE created_at >= ?')
      .bind(sevenDaysAgo)
      .first<{ cnt: number }>(),
    env.DB.prepare('SELECT COUNT(*) AS cnt FROM sessions WHERE expires_at > ?')
      .bind(now)
      .first<{ cnt: number }>(),
    env.DB.prepare('SELECT COUNT(DISTINCT user_id) AS cnt FROM sessions WHERE created_at >= ?')
      .bind(oneDayAgo)
      .first<{ cnt: number }>(),
    env.DB.prepare('SELECT COUNT(*) AS cnt, COALESCE(SUM(size), 0) AS bytes FROM user_documents').first<{
      cnt: number;
      bytes: number;
    }>(),
    env.DB.prepare('SELECT COUNT(*) AS cnt FROM feedbacks').first<{ cnt: number }>(),
    env.DB.prepare(
      `SELECT u.name, u.email, u.created_at AS createdAt,
              COUNT(d.doc_key) AS docCount,
              COALESCE(SUM(d.size), 0) AS totalBytes
       FROM users u
       LEFT JOIN user_documents d ON d.user_id = u.id
       GROUP BY u.id
       ORDER BY u.created_at DESC
       LIMIT 15`
    ).all<{
      name: string;
      email: string;
      createdAt: number;
      docCount: number;
      totalBytes: number;
    }>(),
    env.DB.prepare('SELECT doc_key AS docKey, size FROM user_documents').all<{
      docKey: string;
      size: number;
    }>(),
    env.DB.prepare(
      'SELECT id, category, message, status, author_label AS authorLabel, created_at AS createdAt FROM feedbacks ORDER BY created_at DESC LIMIT 10'
    ).all<{
      id: string;
      category: string;
      message: string;
      status: string;
      authorLabel: string;
      createdAt: number;
    }>(),
  ]);

  const breakdownMap = new Map<string, { label: string; count: number; bytes: number }>();
  for (const row of docRowsRes.results || []) {
    const category = row.docKey.startsWith('year-')
      ? '연도 데이터 (일정·시간표·가계부)'
      : row.docKey === 'config.json'
        ? '사용자 설정 (config.json)'
        : '기타/레거시 문서';
    const prev = breakdownMap.get(category) || { label: category, count: 0, bytes: 0 };
    prev.count += 1;
    prev.bytes += row.size || 0;
    breakdownMap.set(category, prev);
  }

  return Response.json(
    {
      totalUsers: usersRow?.cnt ?? 0,
      todaySignups: todayUsersRow?.cnt ?? 0,
      weekSignups: weekUsersRow?.cnt ?? 0,
      activeSessions: sessionsRow?.cnt ?? 0,
      todayActiveUsers: dauRow?.cnt ?? 0,
      totalDocuments: docsRow?.cnt ?? 0,
      totalBytes: docsRow?.bytes ?? 0,
      totalFeedbacks: fbRow?.cnt ?? 0,
      docBreakdown: Array.from(breakdownMap.values()),
      recentUsers: (recentUsersRes.results || []).map((u) => ({
        name: u.name,
        emailMasked: maskEmail(u.email),
        createdAt: u.createdAt,
        docCount: u.docCount,
        totalBytes: u.totalBytes,
      })),
      recentFeedbacks: recentFbRes.results || [],
      checkedAt: now,
    },
    { status: 200 }
  );
};
