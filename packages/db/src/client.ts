import { drizzle } from 'drizzle-orm/d1'

import type { D1DatabaseBinding } from './d1'
import * as schema from './schema'

export interface DatabaseEnv {
  DB: D1DatabaseBinding
}

export const createDb = (d1: D1DatabaseBinding) =>
  drizzle<typeof schema>(d1 as never, { schema })

export type Db = ReturnType<typeof createDb>
