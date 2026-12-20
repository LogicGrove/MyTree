import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { CompactEncrypt, generateKeyPair, exportJWK } from 'jose'
import pg from 'pg'
import { handler } from '../server/http.mjs'

const origin = 'https://logicgrove.github.io'
const requests = []
const server = createServer(handler(async (operation, payload) => {
  requests.push({ operation, payload })
  if (operation === 'read') throw new Error('locked')
  if (operation === 'login') throw new Error('credentials')
  if (operation === 'delete') throw new Error('private database details')
  return true
}, origin))
server.listen(0, '127.0.0.1')
await once(server, 'listening')
after(() => server.close())
const url = 'http://127.0.0.1:' + server.address().port + '/rest/v1/rpc/mytree'
const post = (body, site = origin) => fetch(url, {
  method: 'POST', headers: { origin: site, 'content-type': 'application/json' },
  body: JSON.stringify(body),
})
const payload = { code: 'A0A0A0A0A0A0' }
const owner = { ...payload, key: crypto.randomUUID() }
const { publicKey } = await generateKeyPair('ECDH-ES', { crv:'P-256' })
const { x, y } = await exportJWK(publicKey)
const create = { key: owner.key, publicKey: x + '.' + y, name: 'Leo', design: 35, zone: 'Europe/Madrid' }
const proof = Buffer.alloc(32).toString('base64url')
const wrapped = await new CompactEncrypt(new Uint8Array(100))
  .setProtectedHeader({ alg: 'dir', enc: 'A256GCM' }).encrypt(new Uint8Array(32))
const envelope = await new CompactEncrypt(new Uint8Array(80))
  .setProtectedHeader({ alg: 'ECDH-ES', enc: 'A256GCM' }).encrypt(publicKey)
const send = { ...payload, color: 'ice', envelope }

test('Pages preflight and JSON requests share an explicit, uncached origin', async () => {
  const options = await fetch(url, { method: 'OPTIONS', headers: { origin } })
  assert.equal(options.status, 204)
  assert.equal(options.headers.get('access-control-allow-origin'), origin)
  const data = { operation: 'view', payload }
  const response = await post(data)
  assert.equal(response.status, 200)
  assert.equal(response.headers.get('access-control-allow-origin'), origin)
  assert.equal(response.headers.get('cache-control'), 'no-store')
  assert.equal(response.headers.get('x-content-type-options'), 'nosniff')
  assert.match(response.headers.get('strict-transport-security'), /max-age=[1-9]/)
  assert.equal(await response.json(), true)
  assert.deepEqual(requests, [data])
})

test('unconfigured service reports no readiness without invoking SQL or exposing errors', async () => {
  const before = requests.length
  const readyUrl = new URL('/ready', url)
  assert.equal((await fetch(readyUrl)).status,403)
  const response = await fetch(readyUrl, { headers: { origin } })
  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), { ready: false })
  assert.equal(requests.length, before)
})

test('cross-origin, malformed, oversized and unknown calls never reach SQL', async () => {
  const before = requests.length
  assert.equal((await post({ operation: 'view', payload }, 'https://other.invalid')).status, 403)
  const absent = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ operation: 'view', payload }) })
  assert.equal(absent.status, 403)
  assert.equal((await post({ operation: 'admin', payload })).status, 400)
  assert.equal((await post({ operation: 'view', payload: null })).status, 400)
  assert.equal((await post({ operation: 'view', payload: { code: 'a'.repeat(9000) } })).status, 413)
  const chunked = await fetch(url, {
    method: 'POST', headers: { origin, 'content-type': 'application/json' }, duplex: 'half',
    body: (async function* () { yield Buffer.alloc(4096); yield Buffer.alloc(4097) })(),
  })
  assert.equal(chunked.status, 413)
  assert.equal((await fetch(url)).status, 405)
  assert.equal(requests.length, before)
})

test('only the fields required for each operation reach the database', async () => {
  const before = requests.length
  for (const [operation, data] of [
    ['view', { ...owner, d: 'private component' }],
    ['view', { ...owner, code: [payload.code] }],
    ['read', { ...payload, id: crypto.randomUUID() }],
    ['remove', { ...owner, id: 'invalid' }],
    ['delete', payload],
    ['login', { handle: 'leo', proof, password: 'plaintext' }],
    ['send', { ...send, author: 'Nora', message: 'plaintext' }],
    ['send', { ...send, color: 'unknown' }],
    ['create', { ...create, handle: 'leo' }],
    ['create', { ...create, design: 36 }],
    ['create', { ...create, publicKey: proof + '.' + proof }],
    ['create', { ...create, name: '   ' }],
    ['create', { ...create, handle: 'leo', proof, wrapped: envelope }],
  ]) assert.equal((await post({ operation, payload: data })).status, 400, operation)
  assert.equal((await post({ operation: 'view', payload, message: 'plaintext' })).status, 400)
  assert.equal(requests.length, before)
})

test('the account and note formats are separate and only expected JWE fields are accepted', async () => {
  for (const data of [create, { ...create, handle: 'leo', proof, wrapped }]) {
    assert.equal((await post({ operation: 'create', payload: data })).status, 200)
  }
  assert.equal((await post({ operation: 'send', payload: send })).status, 200)
  const before = requests.length
  const parts = envelope.split('.')
  const header = JSON.parse(Buffer.from(parts[0], 'base64url'))
  for (const changes of [{ alg: 'dir' }, { enc: 'A128GCM' }, { zip: 'DEF' }, { jku: 'https://example.invalid' },
    { epk: { ...header.epk, crv: 'P-384' } }, { epk: { ...header.epk, d: proof } }]) {
    parts[0] = Buffer.from(JSON.stringify({ ...header, ...changes })).toString('base64url')
    assert.equal((await post({ operation: 'send', payload: { ...send, envelope: parts.join('.') } })).status, 400)
  }
  assert.equal((await post({ operation: 'send', payload: { ...send, envelope: wrapped } })).status, 400)
  assert.equal(requests.length, before)
})

test('only notes can carry an integer ornament code from 0 to 26', async () => {
  for (const [ornament,status] of [[0,200],[26,200],[-1,400],[27,400],[0.2,400],['1',400],[null,400]]) {
    const decorated = await new CompactEncrypt(new Uint8Array(80))
      .setProtectedHeader({ alg: 'ECDH-ES', enc: 'A256GCM', ornament }).encrypt(publicKey)
    assert.equal((await post({ operation: 'send', payload: { ...send, envelope: decorated } })).status, status)
  }
  const tagged = await new CompactEncrypt(new Uint8Array(100))
    .setProtectedHeader({ alg: 'dir', enc: 'A256GCM', ornament: 1 }).encrypt(new Uint8Array(32))
  assert.equal((await post({ operation: 'create', payload: { ...create, handle: 'leo', proof, wrapped: tagged } })).status, 400)
})

test('known application errors are kept and database diagnostics are private', async () => {
  const locked = await post({ operation: 'read', payload: { ...owner, id: crypto.randomUUID() } })
  assert.equal(locked.status, 403)
  assert.deepEqual(await locked.json(), { message: 'locked' })
  const failed = await post({ operation: 'delete', payload: owner })
  assert.equal(failed.status, 503)
  assert.deepEqual(await failed.json(), { message: 'unavailable' })
})

test('login attempts are limited by handle without blocking a second account', async () => {
  const login = handle => post({ operation: 'login', payload: { handle, proof } })
  const before = requests.length
  for (let i = 0; i < 8; i++) assert.equal((await login('testone')).status, 401)
  const limited = await login('testone')
  assert.equal(limited.status, 429)
  assert.ok(Number(limited.headers.get('retry-after')) > 0)
  assert.equal(requests.length, before + 8)
  assert.equal((await login('testtwo')).status, 401)
})

test('PostgreSQL always verifies TLS, independent of DSN options', async () => {
  const { poolOptions } = await import('../server/postgres.mjs')
  for (const options of ['', '?sslmode=require', '?sslmode=disable', '?ssl=no-verify&host=other.invalid']) {
    const client = new pg.Client(poolOptions('postgresql://test:test@db.invalid/db' + options))
    assert.equal(client.host, 'db.invalid')
    assert.equal(client.ssl.rejectUnauthorized, true)
    assert.equal(client.ssl.minVersion, 'TLSv1.2')
  }
  for (const value of [undefined, 'not a URL', 'http://example.invalid', 'postgres://%2Ftmp/db']) {
    assert.throws(() => poolOptions(value), /DATABASE_URL/)
  }
})


test('sender labels must be separate encrypted values without nested headers', async () => {
  const seal = sender => new CompactEncrypt(new Uint8Array(80))
    .setProtectedHeader({ alg: 'ECDH-ES', enc: 'A256GCM', sender }).encrypt(publicKey)
  for (const [sender, status] of [[envelope, 200], ['Inés', 400], [wrapped, 400], [await seal(envelope), 400]]) {
    const payload = { ...send, envelope: await seal(sender) }
    assert.equal((await post({ operation: 'send', payload })).status, status)
  }
})
