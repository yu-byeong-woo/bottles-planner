import { getSessionUser } from '../../_lib/auth';
import {
  SecurityEnv,
  checkRateLimit,
  getClientMeta,
  isAllowedOrigin,
  notifySecurityAlert,
} from '../../_lib/security';

const SAFE_KEY_RE = /^[a-zA-Z0-9._-]{1,80}\.json$/;
const MAX_SYNC_BYTES = 2 * 1024 * 1024; // 문서당 최대 2MB

interface PutSyncBody {
  key?: string;
  payload?: unknown;
  lastKnownModifiedTime?: string;
  forceOverwrite?: boolean;
}

export const onRequestGet = async (context: {
  request: Request;
  env: SecurityEnv;
}): Promise<Response> => {
  const { request, env } = context;
  if (!isAllowedOrigin(request)) {
    return Response.json({ error: 'Forbidden' }, { status: 403 });
  }
  if (!env.DB) {
    return Response.json({ error: 'D1 데이터베이스가 연결되지 않았습니다.' }, { status: 503 });
  }

  const user = await getSessionUser(request, env);
  if (!user) {
    return Response.json({ error: '로그인이 필요합니다.' }, { status: 401 });
  }

  const url = new URL(request.url);
  const key = url.searchParams.get('key');

  if (key) {
    if (!SAFE_KEY_RE.test(key)) {
      return Response.json({ error: '잘못된 문서 키입니다.' }, { status: 400 });
    }
    const row = await env.DB.prepare(
      'SELECT doc_key, content, updated_at, size FROM user_documents WHERE user_id = ? AND doc_key = ?'
    )
      .bind(user.id, key)
      .first<{ doc_key: string; content: string; updated_at: string; size: number }>();

    if (!row) {
      return Response.json({ error: '문서를 찾을 수 없습니다.' }, { status: 404 });
    }
    return new Response(row.content, {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=UTF-8',
        'X-Updated-At': row.updated_at,
      },
    });
  }

  const list = await env.DB.prepare(
    'SELECT doc_key, updated_at, size FROM user_documents WHERE user_id = ? ORDER BY doc_key ASC'
  )
    .bind(user.id)
    .all<{ doc_key: string; updated_at: string; size: number }>();

  const files = list.results.map((r) => ({
    id: r.doc_key,
    name: r.doc_key,
    modifiedTime: r.updated_at,
    size: String(r.size),
  }));

  return Response.json({ files }, { status: 200 });
};

export const onRequestPut = async (context: {
  request: Request;
  env: SecurityEnv;
}): Promise<Response> => {
  const { request, env } = context;
  const meta = getClientMeta(request);

  if (!isAllowedOrigin(request)) {
    await notifySecurityAlert(env, request, '동기화 API 비정상 Origin 차단', 'Origin 불일치');
    return Response.json({ error: 'Forbidden' }, { status: 403 });
  }

  if (!checkRateLimit(`sync:${meta.ip}`, 120, 60_000)) {
    return Response.json({ error: '요청이 너무 많습니다.' }, { status: 429 });
  }

  if (!env.DB) {
    return Response.json({ error: 'D1 데이터베이스가 연결되지 않았습니다.' }, { status: 503 });
  }

  const user = await getSessionUser(request, env);
  if (!user) {
    return Response.json({ error: '로그인이 필요합니다.' }, { status: 401 });
  }

  const rawText = await request.text();
  if (rawText.length > MAX_SYNC_BYTES) {
    return Response.json({ error: '동기화 데이터 크기가 너무 큽니다.' }, { status: 413 });
  }

  let body: PutSyncBody;
  try {
    body = JSON.parse(rawText) as PutSyncBody;
  } catch {
    return Response.json({ error: '잘못된 JSON 형식입니다.' }, { status: 400 });
  }

  const key = (body.key || '').trim();
  if (!SAFE_KEY_RE.test(key)) {
    return Response.json({ error: '잘못된 문서 키입니다.' }, { status: 400 });
  }
  if (body.payload === undefined) {
    return Response.json({ error: 'payload가 필요합니다.' }, { status: 400 });
  }

  if (body.lastKnownModifiedTime && !body.forceOverwrite) {
    const existing = await env.DB.prepare(
      'SELECT updated_at FROM user_documents WHERE user_id = ? AND doc_key = ?'
    )
      .bind(user.id, key)
      .first<{ updated_at: string }>();

    if (existing && existing.updated_at !== body.lastKnownModifiedTime) {
      return Response.json(
        { error: 'Conflict', remoteModifiedTime: existing.updated_at },
        { status: 409 }
      );
    }
  }

  const content = JSON.stringify(body.payload);
  const size = new TextEncoder().encode(content).byteLength;
  const updatedAt = new Date().toISOString();

  await env.DB.prepare(
    `INSERT INTO user_documents (user_id, doc_key, content, updated_at, size)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(user_id, doc_key) DO UPDATE SET
       content = excluded.content,
       updated_at = excluded.updated_at,
       size = excluded.size`
  )
    .bind(user.id, key, content, updatedAt, size)
    .run();

  return Response.json(
    {
      id: key,
      name: key,
      modifiedTime: updatedAt,
      size: String(size),
    },
    { status: 200 }
  );
};
