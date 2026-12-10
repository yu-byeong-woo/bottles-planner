import { getSessionUser } from '../../_lib/auth';
import { SecurityEnv } from '../../_lib/security';

export const onRequestGet = async (context: {
  request: Request;
  env: SecurityEnv;
}): Promise<Response> => {
  const { request, env } = context;
  const user = await getSessionUser(request, env);
  if (!user) {
    return Response.json({ user: null }, { status: 200 });
  }
  return Response.json(
    {
      user: {
        idHash: user.idHash,
        name: user.name,
        email: user.email,
        isDeveloper: user.isDeveloper,
        mode: 'cloud',
      },
    },
    { status: 200 }
  );
};
