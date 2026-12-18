const operations = new Set(['create', 'view', 'send', 'read', 'remove', 'delete'])
const statuses = new Map([['denied', 403], ['locked', 403], ['invalid', 400], ['missing', 404]])
export const endpoint = '/rest/v1/rpc/mytree'

export function handler(rpc, allowedOrigin) {
  return async (req, res) => {
    res.setHeader('Content-Type', 'application/json; charset=utf-8')
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    const fail = (status, message = 'invalid') => res.writeHead(status).end(JSON.stringify({ message }))
    if (req.url === '/' && req.method === 'GET') return res.end('{"service":"MyTree"}')
    if (req.url !== endpoint) return fail(404, 'missing')
    if (allowedOrigin) {
      res.setHeader('Vary', 'Origin')
      if (req.headers.origin && req.headers.origin !== allowedOrigin) return fail(403, 'denied')
      res.setHeader('Access-Control-Allow-Origin', allowedOrigin)
      res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS')
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type')
    }
    if (req.method === 'OPTIONS') return res.writeHead(204).end()
    if (req.method !== 'POST') return fail(405)
    if (req.headers['content-type']?.split(';')[0].trim() !== 'application/json') return fail(415)

    let body
    try {
      const chunks = []
      let size = 0
      for await (const chunk of req) {
        size += chunk.length
        if (size > 8192) return fail(413)
        chunks.push(chunk)
      }
      body = JSON.parse(Buffer.concat(chunks).toString('utf8'))
    } catch { return fail(400) }
    const { operation, payload } = body ?? {}
    if (!operations.has(operation) || !payload || typeof payload !== 'object' || Array.isArray(payload)) {
      return fail(400)
    }

    try {
      res.end(JSON.stringify(await rpc(operation, payload)))
    } catch (error) {
      // Only application errors may leave the server. Never log note contents or keys.
      const status = statuses.get(error.message)
      if (status) return fail(status, error.message)
      if (error.code === '22P02') return fail(400)
      console.error('MyTree database request failed', error.code ?? 'unknown')
      return fail(503, 'unavailable')
    }
  }
}
