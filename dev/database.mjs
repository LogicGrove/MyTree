import { readFile } from 'node:fs/promises'
import { PGlite } from '@electric-sql/pglite'
import { queryTree } from '../server/ornament.mjs'

export async function database() {
  const db = new PGlite()
  // Run the migration and RPC as the same ordinary database role, as in production.
  await db.exec(`
    create role mytree_server;
    grant create on database postgres to mytree_server;
    set role mytree_server;
  `)
  await db.exec(await readFile(new URL('../database/001_mytree.sql', import.meta.url), 'utf8'))
  await db.exec('reset role; revoke create on database postgres from mytree_server;')
  const rpc = (operation, payload) => db.transaction(async tx => {
    await tx.exec('set local role mytree_server')
    return queryTree(tx, operation, payload)
  })
  return { db, rpc }
}

