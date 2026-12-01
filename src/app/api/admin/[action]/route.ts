import { z } from 'zod';
import { database, rows } from '@/lib/db';
import {
  bodyJson,
  checkOrigin,
  errorResponse,
  HttpError,
  limit,
  logout,
  newSession,
  requireAdmin,
  verifyPassword,
} from '@/lib/security';
import { mutate } from '@/lib/admin-ops';

const account = z.object({
  email: z.email().max(254),
  password: z.string().min(1).max(128),
});
const dummyHash = '0'.repeat(32) + ':' + '0'.repeat(128);
export async function POST(
  request: Request,
  { params }: { params: Promise<{ action: string }> },
) {
  try {
    const { action } = await params;
    if (action === 'login') {
      checkOrigin(request);
      await limit(request, 'admin-login-shared', 60, 900);
      const input = account.parse(await bodyJson(request, 5000));
      const email = input.email.toLowerCase();
      await limit(request, 'admin-login-account', 8, 900, email);
      const [admin] = await rows<{ id: string; password_hash: string }>(
        'SELECT id,password_hash FROM admins WHERE email=?',
        [email],
        database(),
      );
      const valid = await verifyPassword(
        input.password,
        admin?.password_hash || dummyHash,
      );
      if (!admin || !valid)
        throw new HttpError(401, 'E-posta veya parola yanlış.');
      await newSession(admin.id);
      return Response.json({ ok: true });
    }
    const admin = await requireAdmin(request);
    if (action === 'logout') {
      await logout();
      return Response.json({ ok: true });
    }
    return Response.json(
      await mutate(action, await bodyJson(request), admin.id),
    );
  } catch (error) {
    return errorResponse(error);
  }
}
