import mysql, {
  type Pool,
  type RowDataPacket,
  type ResultSetHeader,
  type PoolConnection,
} from 'mysql2/promise';

// Adapted from Nero Home's lazy pool, prepared queries and transaction wrapper.
const globalDB = globalThis as typeof globalThis & { mirbahcePool?: Pool };
type Param = string | number | boolean | null;
export function database() {
  if (!process.env.DB_NAME || !process.env.DB_USER)
    throw new Error('Database is not configured');
  if (globalDB.mirbahcePool) return globalDB.mirbahcePool;
  const pool = mysql.createPool({
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    connectionLimit: 5,
    queueLimit: 40,
    connectTimeout: 8000,
    charset: 'utf8mb4',
    timezone: 'Z',
    dateStrings: true,
    ssl:
      process.env.DB_TLS === 'true' ? { rejectUnauthorized: true } : undefined,
  });
  pool.on('connection', (connection) => {
    void connection.query("SET time_zone='+00:00'");
  });
  return (globalDB.mirbahcePool = pool);
}
export async function rows<T>(
  sql: string,
  params: Param[] = [],
  cx: Pool | PoolConnection = database(),
): Promise<T[]> {
  const [result] = await cx.execute<RowDataPacket[]>(sql, params);
  return result as T[];
}
export async function execute(
  sql: string,
  params: Param[] = [],
  cx: Pool | PoolConnection = database(),
) {
  const [result] = await cx.execute<ResultSetHeader>(sql, params);
  return result;
}
export async function transaction<T>(
  callback: (cx: PoolConnection) => Promise<T>,
) {
  const cx = await database().getConnection();
  try {
    await cx.beginTransaction();
    const result = await callback(cx);
    await cx.commit();
    return result;
  } catch (error) {
    await cx.rollback();
    throw error;
  } finally {
    cx.release();
  }
}
export function json<T>(value: unknown): T {
  return (typeof value === 'string' ? JSON.parse(value) : value) as T;
}
