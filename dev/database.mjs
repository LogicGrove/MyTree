import { readFile } from 'node:fs/promises'
import { PGlite } from '@electric-sql/pglite'

export async function database() {
  const db = new PGlite()
  await db.exec('create role anon; create role authenticated;')
  await db.exec(await readFile(new URL('../supabase/migrations/001_mytree.sql', import.meta.url), 'utf8'))
  const rpc = (operation, payload) => db.transaction(async tx => {
    await tx.exec('set local role anon')
    const result = await tx.query('select public.mytree($1, $2) as data', [operation, JSON.stringify(payload)])
    return result.rows[0].data
  })
  return { db, rpc }
}
