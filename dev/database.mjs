import { readFile } from 'node:fs/promises'
import { PGlite } from '@electric-sql/pglite'

export async function database() {
  const db = new PGlite()
  await db.exec('create role anon;')
  await db.exec(await readFile(new URL('../database/001_mytree.sql', import.meta.url), 'utf8'))
  await db.exec('grant execute on function public.mytree(text,jsonb) to anon;')
  const rpc = (operation, payload) => db.transaction(async tx => {
    await tx.exec('set local role anon')
    const result = await tx.query('select public.mytree($1, $2) as data', [operation, JSON.stringify(payload)])
    return result.rows[0].data
  })
  return { db, rpc }
}
