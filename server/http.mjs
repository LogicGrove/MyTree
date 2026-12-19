import { validRequest } from './validation.mjs'
import { preview } from './preview.mjs'

const statuses = new Map([
  ['invalid', 400], ['credentials', 401], ['denied', 403], ['locked', 403], ['missing', 404],
  ['taken', 409], ['full', 409], ['rate', 429],
])
export const endpoint = '/rest/v1/rpc/mytree'
const maxBytes = 8192

// Each process has separate minute budgets per operation. Count peers generously,
// since many visitors can share a proxy. Never use client-supplied forwarding
// headers for identity. PostgreSQL enforces the shared per-tree limits.
function limiter() {
  const limits = { create: 60, login: 240, send: 240, view: 1200, read: 600, remove: 240, delete: 60 }
  const counts = new Map()
  let reset = 0
  return (peer, { operation, payload }) => {
    const now = Date.now()
    if (now >= reset) {
      counts.clear()
      reset = now + 60000
    }
    const limit = limits[operation]
    // The global budget bounds the number of peer and account keys retained.
    // Do not charge a shared proxy for repeated requests already blocked on a handle.
    const budgets = [[operation, limit * 4], [operation + ':' + peer, limit]]
    if (operation === 'login') budgets.push(['handle:' + payload.handle, 8])
    if (operation === 'send') budgets.push(['tree:' + payload.code, 20])
    if (budgets.some(([id, max]) => (counts.get(id) ?? 0) >= max)) return false
    for (const [id] of budgets) counts.set(id, (counts.get(id) ?? 0) + 1)
    return true
  }
}

export function handler(rpc, allowedOrigin, ready = async () => false) {
  const accept = limiter()
  return async (req, res) => {
    res.setHeader('Content-Type', 'application/json; charset=utf-8')
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Referrer-Policy', 'no-referrer')
    if (allowedOrigin?.startsWith('https://')) {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000')
    }
    const fail = (status, message = 'invalid') => {
      if (status === 429) res.setHeader('Retry-After', '60')
      res.writeHead(status).end(JSON.stringify({ message }))
    }
    const failRpc = error => {
      // Only application errors may leave the server. Never log note contents or keys.
      const status = statuses.get(error.message)
      if (status) return fail(status, error.message)
      if (error.code === '22P02') return fail(400)
      console.error('MyTree database request failed')
      return fail(503, 'unavailable')
    }
    if (req.url === '/' && req.method === 'GET') return res.end('{"service":"MyTree"}')
    // Link unfurlers have no Origin. Only a public view, never an owner RPC.
    const invite = /^\/a\/([A-Fa-f0-9]{12})(\.png)?(?:\?(.{1,2048}))?$/.exec(req.url)
    if (invite) {
      // Discard social tracking parameters before looking up or linking the tree.
      if (invite[3] && !invite[3].split('&').every(pair =>
        /^(fbclid|igsh|igshid|utm_[a-z_]+)=[\w.%=+-]+$/.test(pair))) return fail(404, 'missing')
      if (req.method !== 'GET' && req.method !== 'HEAD') return fail(405)
      const payload = { code: invite[1].toUpperCase() }
      if (!accept(req.socket.remoteAddress, { operation: 'view', payload })) return fail(429, 'rate')
      try {
        const tree = await rpc('view', payload)
        return await preview(req, res, payload.code, tree, !!invite[2], !!allowedOrigin)
      } catch (error) { return failRpc(error) }
    }
    const check = req.url === '/ready' && req.method === 'GET'
    if (!check && req.url !== endpoint) return fail(404, 'missing')
    if (!check && req.method !== 'POST' && req.method !== 'OPTIONS') return fail(405)
    if (allowedOrigin) {
      res.setHeader('Vary', 'Origin')
      if (req.headers.origin !== allowedOrigin) return fail(403, 'denied')
      res.setHeader('Access-Control-Allow-Origin', allowedOrigin)
      res.setHeader('Access-Control-Allow-Methods', check ? 'GET' : 'POST, OPTIONS')
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type')
    }
    if (check) {
      const available = await ready().catch(() => false)
      return res.end(JSON.stringify({ ready: available === true }))
    }
    if (req.method === 'OPTIONS') return res.writeHead(204).end()
    if (req.headers['content-type']?.split(';')[0].trim() !== 'application/json') return fail(415)
    if (Number(req.headers['content-length']) > maxBytes) return fail(413)

    let body
    try {
      const chunks = []
      let size = 0
      for await (const chunk of req.iterator({ destroyOnReturn: false })) {
        size += chunk.length
        if (size > maxBytes) {
          req.resume()
          return fail(413)
        }
        chunks.push(chunk)
      }
      body = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks)))
    } catch { return fail(400) }
    if (!validRequest(body)) return fail(400)
    if (!accept(req.socket.remoteAddress, body)) return fail(429, 'rate')

    try {
      res.end(JSON.stringify(await rpc(body.operation, body.payload)))
    } catch (error) { return failRpc(error) }
  }
}

