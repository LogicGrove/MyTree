import { createServer } from 'node:http'
import pg from 'pg'
import { handler } from './http.mjs'
import { poolOptions } from './postgres.mjs'
import { queryTree } from './ornament.mjs'

const pool = process.env.DATABASE_URL ? new pg.Pool(poolOptions(process.env.DATABASE_URL)) : null
pool?.on('error', () => console.error('PostgreSQL connection error'))

// Readiness is public for Pages. Coalesce concurrent checks, return no data
// about roles, tables or connection errors, and never query user records.
let probe, nextProbe = 0
async function ready() {
  if (!pool) return false
  if (!probe || Date.now() >= nextProbe) {
    nextProbe = Date.now() + 30000
    probe = pool.query(`select
      has_function_privilege('mytree_private.mytree(text,jsonb)', 'execute')
      and not row_security_active('mytree_private.trees'::regclass)
      and not row_security_active('mytree_private.messages'::regclass)
      as ready`)
      .then(result => result.rows[0].ready === true).catch(() => false)
  }
  return probe
}

async function rpc(operation, payload) {
  if (!pool) throw new Error('unavailable')
  return queryTree(pool, operation, payload)
}

const origin = process.env.SITE_ORIGIN || 'https://logicgrove.github.io'
if (!/^https:\/\/[a-zA-Z0-9.-]+$/.test(origin) && !/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(origin)) {
  throw new Error('SITE_ORIGIN debe ser el origen HTTPS exacto de la web.')
}
const server = createServer({ headersTimeout: 10000, requestTimeout: 15000 }, handler(rpc, origin, ready))
server.listen(Number(process.env.PORT ?? 3000), '0.0.0.0')
process.once('SIGTERM', () => server.close(() => pool?.end()))

