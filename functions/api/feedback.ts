import { getSessionUser } from '../_lib/auth';
import {
  SecurityEnv,
  checkRateLimit,
  getClientMeta,
  hasSuspiciousPayload,
  isAllowedOrigin,
  notifySecurityAlert,
} from '../_lib/security';

interface FeedbackPayload {
  category?: string;
  message?: string;
  authorLabel?: string;
}

const ALLOWED_CATEGORIES = new Set(['기능요청', '버그', '기타']);

export const onRequestPost = async (context: {
  request: Request;
  env: SecurityEnv;
}): Promise<Response> => {
  const { request, env } = context;
  const meta = getClientMeta(request);

  if (!isAllowedOrigin(request)) {
    await notifySecurityAlert(env, request, '비정상 Origin 요청 차단', '허용되지 않은 Origin');
    return Response.json({ error: 'Forbidden origin' }, { status: 403 });
  }

  if (!checkRateLimit(`fb:${meta.ip}`, 10, 60_000)) {
    await notifySecurityAlert(env, request, '피드백 과다 요청(Rate Limit)', '분당 10회 초과');
    return Response.json({ error: 'Too many requests' }, { status: 429 });
  }

  const rawText = await request.text();
  if (rawText.length > 4096) {
    await notifySecurityAlert(env, request, '과대 페이로드 차단', `크기 ${rawText.length} bytes`);
    return Response.json({ error: 'Payload too large' }, { status: 413 });
  }

  if (hasSuspiciousPayload(rawText)) {
    await notifySecurityAlert(
      env,
      request,
      '악성 패턴(XSS/SQLi) 감지 및 차단',
      '피드백 본문에서 의심 패턴 탐지'
    );
    return Response.json({ error: 'Blocked suspicious input' }, { status: 403 });
  }

  let body: FeedbackPayload;
  try {
    body = JSON.parse(rawText) as FeedbackPayload;
  } catch {
    return Response.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const category = ALLOWED_CATEGORIES.has(body.category || '') ? body.category! : '기타';
  const message = (body.message || '').trim().slice(0, 1500);
  const authorLabel = (body.authorLabel || '익명 사용자').trim().slice(0, 40);

  if (!message) {
    return Response.json({ error: 'Empty message' }, { status: 400 });
  }

  const sessionUser = await getSessionUser(request, env);

  const item = {
    id: crypto.randomUUID().slice(0, 12),
    category,
    message,
    status: '접수됨',
    createdAt: Date.now(),
    authorLabel,
  };

  if (env.DB) {
    try {
      await env.DB.prepare(
        'INSERT INTO feedbacks (id, user_id, category, message, status, author_label, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
      )
        .bind(
          item.id,
          sessionUser?.id || null,
          item.category,
          item.message,
          item.status,
          item.authorLabel,
          item.createdAt
        )
        .run();
    } catch {
      // D1 미초기화 시에도 Discord 알림은 정상 진행
    }
  }

  // 개발자 전용 Discord 채널로 피드백 알림 전송
  if (env.DISCORD_WEBHOOK_URL) {
    const content = [
      `📩 **[Planner 새 피드백] [${category}]**`,
      `- **작성자:** ${authorLabel}`,
      `- **내용:** ${message}`,
    ].join('\n');
    try {
      await fetch(env.DISCORD_WEBHOOK_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content }),
      });
    } catch {
      // ignore webhook error
    }
  }

  return Response.json(item, { status: 201 });
};
