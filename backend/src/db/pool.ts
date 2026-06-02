/**
 * Single shared pg connection pool. The `pg` Pool is safe to share across
 * the whole process and handles connection reuse for us.
 */
import { Pool, PoolClient } from 'pg';
import { config } from '../config';

export const pool = new Pool({
  host: config.db.host,
  port: config.db.port,
  user: config.db.user,
  password: config.db.password,
  database: config.db.database,
});

/**
 * Run `fn` inside a single transaction on a dedicated client.
 * Commits on success, rolls back on any thrown error, and always releases
 * the client. This is the primitive the atomic purchase flow builds on.
 */
export async function withTransaction<T>(
  fn: (client: PoolClient) => Promise<T>,
): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}
