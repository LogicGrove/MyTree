import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { handler } from '../server/http.mjs'

const origin = 'https://logicgrove.github.io'
const requests = []
const server = createServer(handler(async (operation, payload) => {
  requests.push({ operation, payload })
  if (operation === 'read') throw new Error('locked')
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

test('Pages preflight and JSON requests share an explicit, uncached origin', async () => {
  const options = await fetch(url, { method: 'OPTIONS', headers: { origin } })
  assert.equal(options.status, 204)
  assert.equal(options.headers.get('access-control-allow-origin'), origin)
  const data = { operation: 'view', payload }
  const response = await post(data)
  assert.equal(response.status, 200)
  assert.equal(response.headers.get('access-control-allow-origin'), origin)
  assert.equal(response.headers.get('cache-control'), 'no-store')
  assert.equal(await response.json(), true)
  assert.deepEqual(requests, [data])
})

test('cross-origin, malformed, oversized and unknown calls never reach SQL', async () => {
  const before = requests.length
  assert.equal((await post({ operation: 'view', payload }, 'https://other.invalid')).status, 403)
  assert.equal((await post({ operation: 'admin', payload })).status, 400)
  assert.equal((await post({ operation: 'view', payload: null })).status, 400)
  assert.equal((await post({ operation: 'view', payload: { code: 'a'.repeat(9000) } })).status, 413)
  assert.equal((await fetch(url)).status, 405)
  assert.equal(requests.length, before)
})

test('known application errors are kept and database diagnostics are private', async () => {
  const locked = await post({ operation: 'read', payload })
  assert.equal(locked.status, 403)
  assert.deepEqual(await locked.json(), { message: 'locked' })
  const failed = await post({ operation: 'delete', payload })
  assert.equal(failed.status, 503)
  assert.deepEqual(await failed.json(), { message: 'unavailable' })
})
