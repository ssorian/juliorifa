import '@tanstack/react-start/server-only'
import { drizzle } from 'drizzle-orm/node-postgres'

import * as schema from './schema.ts'
import { authConfig } from '../config/auth'
import { createPool } from './pool'
import { reportUnexpected } from '../lib/operations/report'

const pool = createPool(authConfig.databaseURL, (error) =>
  reportUnexpected('db-pool', error),
)

export const db = drizzle(pool, { schema })
