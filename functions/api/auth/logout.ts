import { deleteSession } from '../../_lib/auth';
import { SecurityEnv, isAllowedOrigin } from '../../_lib/security';

export const onRequestPost = async (context: {
  request: Request;
  env: SecurityEnv;
}): Promise<Response> => {
  const { request, env } = context;
  if (!isAllowedOrigin(request)) {
    return Response.json({ error: 'Forbidden origin' }, { status: 403 });
  }

  const clearCookie = await deleteSession(request, env);
  return Response.json(
    { ok: true },
    {
      status: 200,
      headers: {
        'Set-Cookie': clearCookie,
      },
    }
  );
};
