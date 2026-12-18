import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { database } from '../dev/database.mjs'

const { db, rpc } = await database()
after(() => db.close())
const create = () => rpc('create', { name: 'Luz', zone: 'Europe/Madrid' })
const note = { author: 'Tom', message: 'Nos vemos en casa', color: 'ruby' }

test('anonymous clients can use the RPC but cannot select either table', async () => {
  const { rows } = await db.query("select to_regprocedure('public.mytree(text,jsonb)') is not null as installed")
  assert.ok(rows[0].installed, 'Missing tree RPC')
  for (const table of ['trees', 'messages']) {
    await assert.rejects(db.transaction(async tx => {
      await tx.exec('set local role anon')
      await tx.query(`select * from mytree_private.${table}`)
    }), /permission denied/)
  }
})

test('Madrid midnight, Christmas day and next season', async () => {
  for (const [created, expected] of [
    ['2026-12-24T22:59Z', '2026-12-24T23:00:00.000Z'],
    ['2026-12-25T22:59Z', '2026-12-24T23:00:00.000Z'],
    ['2026-12-25T23:00Z', '2027-12-24T23:00:00.000Z'],
  ]) {
    const { rows } = await db.query("select mytree_private.opening($1, 'Europe/Madrid') as instant", [created])
    assert.equal(rows[0].instant.toISOString(), expected)
  }
})

test('no client date or private key unlocks early; guests never see the letter', async () => {
  const owner = await create()
  const guest = { code: owner.code }
  await rpc('send', { ...guest, ...note })
  await db.query("update mytree_private.trees set opens_at = now() + interval '1 day' where code=$1", [owner.code])
  const tree = await rpc('view', owner)
  const id = tree.items[0].id
  assert.deepEqual(tree.items, [{ id, color: 'ruby' }])
  assert.equal(tree.open, false)
  await assert.rejects(rpc('read', { ...owner, id, now: '2099-12-31' }), /locked/)
  await db.query("update mytree_private.trees set opens_at = now() where code=$1", [owner.code])
  const visible = await rpc('view', guest)
  assert.notEqual(visible.opensAt, tree.opensAt)
  assert.deepEqual(visible, { name: 'Luz', design: 0, zone: 'Europe/Madrid', opensAt: visible.opensAt, open: true, items: tree.items })
  await assert.rejects(rpc('read', { ...guest, id }), /denied/)
  assert.deepEqual(await rpc('read', { ...owner, id }), { author: 'Tom', message: 'Nos vemos en casa' })
})

test('only the matching owner can remove notes or delete the entire tree', async () => {
  const a = await create()
  const b = await create()
  await rpc('send', { code: a.code, ...note })
  const { id } = (await rpc('view', a)).items[0]
  await assert.rejects(rpc('delete', { code: a.code, key: b.key }), /denied/)
  await assert.rejects(rpc('remove', { code: a.code, id }), /denied/)
  await assert.rejects(rpc('remove', { ...b, id }), /missing/)
  await rpc('remove', { ...a, id })
  assert.deepEqual((await rpc('view', a)).items, [])
  await rpc('send', { code: a.code, ...note })
  await rpc('delete', a)
  await assert.rejects(rpc('view', { code: a.code }), /missing/)
  assert.equal((await db.query('select * from mytree_private.messages where tree_code=$1', [a.code])).rows.length, 0)
})

test('reject invalid zones, empty messages, unknown colors and oversized text', async () => {
  await assert.rejects(rpc('create', { name: 'Luz', zone: 'Invalid' }), /invalid/)
  const { code } = await create()
  for (const extra of [{ message: ' \n' }, { message: 'x'.repeat(601) }, { color: 'gray' }, { author: '' }]) {
    await assert.rejects(rpc('send', { code, ...note, ...extra }), /invalid/)
  }
})

test('only the creator chooses the shared design and new trees have no notes', async () => {
  const owner = await rpc('create', { name: 'Leo', zone: 'UTC', design: 35 })
  assert.equal((await rpc('view', { code: owner.code })).design, 35)
  assert.deepEqual((await rpc('view', owner)).items, [])
  for (const design of [-1, 36, 'NaN', 0.1]) {
    await assert.rejects(rpc('create', { name: 'Leo', zone: 'UTC', design }), /invalid/)
  }
})
