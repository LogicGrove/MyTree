import { createServer } from 'node:http'
import pg from 'pg'
import { handler } from './http.mjs'
import { poolOptions } from './postgres.mjs'

const pool = new pg.Pool(poolOptions(process.env.DATABASE_URL))
pool.on('error', () => console.error('PostgreSQL connection error'))

async function rpc(operation, payload) {
  const { rows } = await pool.query('select mytree_private.mytree($1::text, $2::jsonb) as data',
    [operation, JSON.stringify(payload)])
  return rows[0].data
}

const origin = process.env.SITE_ORIGIN || 'https://logicgrove.github.io'
if (!/^https:\/\/[a-zA-Z0-9.-]+$/.test(origin) && !/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(origin)) {
  throw new Error('SITE_ORIGIN debe ser el origen HTTPS exacto de la web.')
}
const server = createServer({ headersTimeout: 10000, requestTimeout: 15000 }, handler(rpc, origin))
server.listen(Number(process.env.PORT ?? 3000), '0.0.0.0')
process.once('SIGTERM', () => server.close(() => pool.end()))
