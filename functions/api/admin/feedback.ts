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

  const auth = await verifyDeveloperToken(request, env);
  if (!auth.ok) {
    await notifySecurityAlert(
      env,
      request,
      '비인가 관리자 콘솔 접근 시도',
      auth.reason || '인증 실패'
    );
    return Response.json({ error: 'Unauthorized' }, { status: 403 });
  }

  // 추후 Cloudflare D1 바인딩 연결 시 D1에서 전체 피드백 목록 반환
  return Response.json([], { status: 200 });
};
