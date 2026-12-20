import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { generateKeyPair, exportJWK, CompactEncrypt, compactDecrypt } from 'jose'
import { database } from '../dev/database.mjs'

const { db, rpc } = await database()
after(() => db.close())

const pair = await generateKeyPair('ECDH-ES', { crv: 'P-256' })
const { x, y } = await exportJWK(pair.publicKey)
const publicKey = `${x}.${y}`
const fields = () => ({ name: 'Luz', zone: 'Europe/Madrid', publicKey, key: crypto.randomUUID() })
async function create(extra = {}) {
  const input = { ...fields(), ...extra }
  const created = await rpc('create', input)
  assert.match(created.code, /^[A-F0-9]{12}$/)
  assert.deepEqual(Object.keys(created), ['code'])
  return { code: created.code, key: input.key }
}

const note = { author: 'Tom', message: 'Nos vemos en casa' }
async function letter(code) {
  const color = 'ruby'
  const data = new TextEncoder().encode(JSON.stringify({ code, color, ...note }))
  const envelope = await new CompactEncrypt(data)
    .setProtectedHeader({ alg: 'ECDH-ES', enc: 'A256GCM' }).encrypt(pair.publicKey)
  return { code, color, envelope }
}

test('the private schema, its tables and the RPC are unavailable to ordinary unrelated roles', async () => {
  await db.exec('create role anon')
  const { rows } = await db.query(`
    select to_regprocedure('public.mytree(text,jsonb)') is null as private_only,
      not prosecdef as invoker from pg_proc
    where oid = 'mytree_private.mytree(text,jsonb)'::regprocedure
  `)
  assert.deepEqual(rows, [{ private_only: true, invoker: true }])
  for (const statement of [
    'select * from mytree_private.trees',
    'select * from mytree_private.messages',
    "select mytree_private.mytree('view', '{}'::jsonb)",
  ]) {
    await assert.rejects(db.transaction(async tx => {
      await tx.exec('set local role anon')
      await tx.query(statement)
    }), { code: '42501' })
  }
})

test('login returns only the account key envelope after matching a unique handle and proof', async () => {
  const handle = 'luz_99'
  const proof = Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString('base64url')
  const wrapped = await new CompactEncrypt(new TextEncoder().encode(crypto.randomUUID()))
    .setProtectedHeader({ alg: 'dir', enc: 'A256GCM' }).encrypt(crypto.getRandomValues(new Uint8Array(32)))
  const owner = await create({ handle, proof, wrapped })
  await assert.rejects(create({ handle, proof, wrapped }), /taken/)
  for (const input of [{ handle }, { handle, proof: 'a'.repeat(43) }, { handle: 'other', proof }]) {
    await assert.rejects(rpc('login', input), /credentials/)
  }
  assert.deepEqual(await rpc('login', { handle, proof }), { code: owner.code, wrapped })
  const { rows } = await db.query(`
    select key_hash = sha256(convert_to($1,'UTF8')) as key_hashed,
           proof_hash = sha256(convert_to($2,'UTF8')) as proof_hashed
    from mytree_private.trees where code=$3
  `, [owner.key, proof, owner.code])
  assert.deepEqual(rows, [{ key_hashed: true, proof_hashed: true }])
  const guest = await rpc('view', { code: owner.code })
  assert.deepEqual(Object.keys(guest).sort(), ['design', 'items', 'name', 'open', 'opensAt', 'publicKey', 'zone'])
  await rpc('delete', owner)
  await assert.rejects(rpc('login', { handle, proof }), /credentials/)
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

test('only the owner gets the encrypted note after the server unlocks it', async () => {
  const owner = await create()
  const guest = { code: owner.code }
  const sent = await letter(owner.code)
  await rpc('send', sent)
  await db.query("update mytree_private.trees set opens_at = now() + interval '1 day' where code=$1", [owner.code])
  const tree = await rpc('view', owner)
  const id = tree.items[0].id
  assert.deepEqual(tree.items, [{ id, color: 'ruby' }])
  assert.equal(tree.open, false)
  await assert.rejects(rpc('read', { ...owner, id, now: '2099-12-31' }), /locked/)
  await db.query('update mytree_private.trees set opens_at = now() where code=$1', [owner.code])
  const visible = await rpc('view', guest)
  assert.notEqual(visible.opensAt, tree.opensAt)
  assert.deepEqual(visible, { name: 'Luz', design: 0, zone: 'Europe/Madrid', publicKey, opensAt: visible.opensAt, open: true, items: tree.items })
  await assert.rejects(rpc('read', { ...guest, id }), /denied/)
  await assert.rejects(rpc('read', { ...guest, id, key: crypto.randomUUID() }), /denied/)
  const read = await rpc('read', { ...owner, id })
  assert.deepEqual(read, { envelope: sent.envelope })
  const { plaintext } = await compactDecrypt(read.envelope, pair.privateKey, {
    keyManagementAlgorithms: ['ECDH-ES'], contentEncryptionAlgorithms: ['A256GCM'],
  })
  assert.deepEqual(JSON.parse(new TextDecoder().decode(plaintext)), { ...guest, color: 'ruby', ...note })
})

test('locked guest and owner views show new designs and legacy colors without exposing envelopes or headers', async () => {
  const owner = await create()
  const { code } = owner
  await db.query("update mytree_private.trees set opens_at = now() + interval '1 day' where code=$1", [code])
  await rpc('send', await letter(code))
  for (const [color, ornament] of [['rose', 0], ['ice', 26], ['gold', 99]]) {
    const bytes = new TextEncoder().encode(JSON.stringify({ code, color, ...note }))
    const envelope = await new CompactEncrypt(bytes)
      .setProtectedHeader({ alg: 'ECDH-ES', enc: 'A256GCM', ornament }).encrypt(pair.publicKey)
    await rpc('send', { code, color, envelope })
  }
  const guest = await rpc('view', { code })
  assert.equal(guest.open, false)
  assert.deepEqual(guest, await rpc('view', owner))
  const styles = Object.fromEntries(guest.items.map(({ id, color, ...rest }) => [color, rest]))
  assert.deepEqual(styles, { ruby: {}, rose: { ornament: 0 }, ice: { ornament: 26 }, gold: {} })
  await assert.rejects(rpc('read', { ...owner, id: guest.items[1].id }), /locked/)
})

test('an owner cannot read or remove a note belonging to another tree', async () => {
  const a = await create()
  const b = await create()
  const sent = await letter(a.code)
  await rpc('send', sent)
  const { id } = (await rpc('view', a)).items[0]
  await db.query('update mytree_private.trees set opens_at = now() where code=$1', [b.code])
  await assert.rejects(rpc('read', { ...b, id }), /missing/)
  await assert.rejects(rpc('delete', { code: a.code, key: b.key }), /denied/)
  await assert.rejects(rpc('view', { code: a.code, key: b.key }), /denied/)
  await assert.rejects(rpc('remove', { code: a.code, id }), /denied/)
  await assert.rejects(rpc('remove', { ...b, id }), /missing/)
  await rpc('remove', { ...a, id })
  assert.deepEqual((await rpc('view', a)).items, [])
  await rpc('send', sent)
  await rpc('delete', a)
  await assert.rejects(rpc('view', { code: a.code }), /missing/)
  assert.equal((await db.query('select * from mytree_private.messages where tree_code=$1', [a.code])).rows.length, 0)
})

test('reject invalid tree fields, incomplete accounts, plaintext sends and malformed envelopes', async () => {
  for (const extra of [
    { zone: 'Invalid' }, { name: ' ' }, { name: 'x'.repeat(33) }, { key: null }, { key: 'short' },
    { publicKey: null }, { publicKey: 'short' }, { handle: 'luz' }, { handle: 'luz', proof: 'p'.repeat(43) },
  ]) await assert.rejects(rpc('create', { ...fields(), ...extra }), /invalid/)
  const { code } = await create()
  await assert.rejects(rpc('send', { code, ...note, color: 'ruby' }), /invalid/)
  const sent = await letter(code)
  for (const extra of [{ envelope: '' }, { envelope: 'x'.repeat(500) }, { envelope: 'x'.repeat(6001) + sent.envelope }, { color: 'gray' }]) {
    await assert.rejects(rpc('send', { ...sent, ...extra }), /invalid/)
  }
  assert.deepEqual((await rpc('view', { code })).items, [])
})

test('per-tree send limits reset after a minute and total capacity remains bounded', async () => {
  const { code } = await create()
  const sent = await letter(code)
  for (let i = 0; i < 20; i++) await rpc('send', sent)
  await assert.rejects(rpc('send', sent), /rate/)
  const other = await create()
  await rpc('send', await letter(other.code))
  await db.query("update mytree_private.messages set sent_at=now()-interval '2 minutes' where tree_code=$1", [code])
  await db.query(`
    insert into mytree_private.messages(tree_code, envelope, color, sent_at)
    select $1, $2, 'ruby', now()-interval '2 minutes' from generate_series(1,219)
  `, [code, sent.envelope])
  await rpc('send', sent)
  await assert.rejects(rpc('send', sent), /full/)
  assert.equal((await rpc('view', { code })).items.length, 240)
})

test('only the creator chooses the shared design and new trees have no notes', async () => {
  const owner = await create({ name: 'Leo', zone: 'UTC', design: 35 })
  assert.equal((await rpc('view', { code: owner.code })).design, 35)
  assert.deepEqual((await rpc('view', owner)).items, [])
  for (const design of [-1, 36, 'NaN', 0.1]) {
    await assert.rejects(rpc('create', { ...fields(), design }), /invalid/)
  }
})


test('only the authenticated owner receives the encrypted sender while the letter is locked', async () => {
  const { sealNote } = await import('../src/vault.ts')
  const { code, key } = await create()
  await db.query("update mytree_private.trees set opens_at=now()+interval '1 day' where code=$1", [code])
  const envelope = await sealNote(publicKey, code, 'ice', note, 18)
  await rpc('send', { code, color: 'ice', envelope })
  const guest = await rpc('view', { code })
  const owner = await rpc('view', { code, key })
  const { sender, ...rest } = owner.items[0]
  assert.equal(typeof sender, 'string')
  assert.deepEqual(rest, guest.items[0])
  assert.equal(rest.ornament, 18)
  assert.equal(JSON.stringify(owner).includes(note.message), false)
  await assert.rejects(rpc('view', { code, key: crypto.randomUUID() }), /denied/)
  await assert.rejects(rpc('read', { code, key, id: rest.id }), /locked/)
})
