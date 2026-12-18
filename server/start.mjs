import { createServer } from 'node:http'
import pg from 'pg'
import { handler } from './http.mjs'

const connectionString = process.env.DATABASE_URL
if (!connectionString) throw new Error('Falta DATABASE_URL en el servidor de MyTree.')
const pool = new pg.Pool({
  connectionString, max: 3, idleTimeoutMillis: 10000, connectionTimeoutMillis: 10000,
})
pool.on('error', error => console.error('PostgreSQL connection error', error.code))

async function rpc(operation, payload) {
  const { rows } = await pool.query('select public.mytree($1::text, $2::jsonb) as data',
    [operation, JSON.stringify(payload)])
  return rows[0].data
}

const origin = process.env.SITE_ORIGIN || 'https://logicgrove.github.io'
const server = createServer(handler(rpc, origin))
server.listen(Number(process.env.PORT ?? 3000), '0.0.0.0')
process.once('SIGTERM', () => server.close(() => pool.end()))
