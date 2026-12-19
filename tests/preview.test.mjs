import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { inflateSync } from 'node:zlib'
import { handler } from '../server/http.mjs'
import deployment from '../deployment.json' with { type: 'json' }

const code = '012345ABCDEF'
const path = '/a/' + code
const tree = { name: 'Luz & "Sol" <script>', publicKey: 'key-must-stay-out', design: 0,
  items: [{ id: 'hidden-id', color: 'ice', message: 'private-note' }] }
const calls = []
let exists = true
const server = createServer(handler(async (operation, payload) => {
  calls.push({ operation, payload })
  if (!exists) throw new Error('missing')
  return tree
}, 'https://logicgrove.github.io'))
server.listen(0, '127.0.0.1')
await once(server, 'listening')
after(() => server.close())
const get = (suffix = '', options) => fetch('http://127.0.0.1:' + server.address().port + path + suffix, options)

test('a crawler without Origin gets a safe, personalized card and only a public invitation', async () => {
  const response = await get('', { headers: { 'x-forwarded-host':'spoof.example' } })
  assert.equal(response.status, 200)
  assert.match(response.headers.get('content-type'), /^text\/html/)
  assert.match(response.headers.get('content-security-policy'), /default-src 'none'/)
  const html = await response.text()
  assert.match(html, /property="og:title" content="[^"]*Luz &amp; &quot;Sol&quot; &lt;script&gt;/)
  assert.match(html, /property="og:description" content="[^"]+Navidad/)
  assert.ok(html.includes('property="og:image" content="' + deployment.apiOrigin + path + '.png"'))
  assert.ok(html.includes('property="og:url" content="' + deployment.apiOrigin + path + '"'))
  assert.match(html, /name="twitter:card" content="summary_large_image"/)
  assert.ok(html.includes('href="https://logicgrove.github.io/MyTree/#a/' + code + '"'))
  assert.doesNotMatch(html, /spoof\.example|key-must-stay-out|hidden-id|private-note|#mi\//)
  assert.deepEqual(calls, [{ operation: 'view', payload: { code } }])
})

test('only public codes can reach preview lookup, HEAD follows GET without a response body', async () => {
  const tracked = await get('?utm_source=ig&igsh=test123%3D%3D&fbclid=tracked')
  assert.equal(tracked.status, 200)
  assert.doesNotMatch(await tracked.text(), /utm_source|igsh=|fbclid/)
  for (const suffix of ['', '.png']) {
    const response = await get(suffix, { method:'HEAD' })
    assert.equal(response.status, 200)
    assert.equal(await response.text(), '')
    assert.match(response.headers.get('content-type'), suffix ? /^image\/png/ : /^text\/html/)
  }
  const before = calls.length
  for (const suffix of ['A', '/secret', '.pngx', '?key=secret', '/%3Cscript%3E']) {
    assert.equal((await get(suffix)).status, 404)
  }
  assert.equal((await get('', { method: 'POST' })).status, 405)
  assert.equal(calls.length, before)
})

test('PNG responds to design and ornament changes, and is unavailable once the tree is gone', async () => {
  const image = async () => {
    const response = await get('.png')
    assert.equal(response.status, 200)
    assert.equal(response.headers.get('content-type'), 'image/png')
    const data = Buffer.from(await response.arrayBuffer())
    assert.equal(data.subarray(0, 8).toString('hex'), '89504e470d0a1a0a')
    assert.equal(data.readUInt32BE(16), 1200)
    assert.equal(data.readUInt32BE(20), 630)
    const start = data.indexOf('IDAT')
    return inflateSync(data.subarray(start+4, start+4+data.readUInt32BE(start-4)))
  }
  const original = await image()
  tree.design = 35
  const restyled = await image()
  assert.ok(!original.equals(restyled))
  tree.items[0].color = 'rose'
  const rose = await image()
  assert.ok(!restyled.equals(rose))
  tree.items[0].ornament = 2
  assert.ok(!rose.equals(await image()))
  exists = false
  for (const suffix of ['', '.png']) assert.equal((await get(suffix)).status, 404)
})
