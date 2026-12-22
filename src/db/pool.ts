import { Pool } from 'pg'

/**
 * Every client keeps its own error listener. The pool only listens while a client
 * is idle, so a socket dropped inside a transaction would be an uncaught error and
 * kill the process; with a listener only that query fails.
 */
export function createPool(
  connectionString: string | undefined,
  onError: (error: Error) => void,
) {
  const pool = new Pool({
    // Never fall back to PG* variables or localhost when unconfigured.
    connectionString:
      connectionString || 'postgres://database-url-not-configured.invalid/none',
    max: 10,
    idleTimeoutMillis: 10_000,
    // A saturated or unreachable database must fail, never hang a request.
    connectionTimeoutMillis: 10_000,
  })
  pool.on('connect', (client) => client.on('error', onError))
  // Idle errors are re-emitted here after the client listener reported them.
  pool.on('error', () => {})
  return pool
}
