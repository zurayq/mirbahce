import type { PoolConnection } from 'mysql2/promise';
import { execute } from './db';
import { id } from './model';

export async function adminActivity(adminId: string, action: string, value?: unknown, cx?: PoolConnection) {
  const target = id.safeParse(value);
  const record = execute('INSERT INTO admin_activity (admin_id,action,target) VALUES (?,?,?)',
    [adminId, action, target.success ? target.data : null], cx);
  if (cx) await record;
  else await record.catch(() => console.error('Administrator activity write failed', action));
}
