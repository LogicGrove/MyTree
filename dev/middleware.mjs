export function attach(server, rpc) {
  server.middlewares.use('/rest/v1/rpc/mytree', async (req, res) => {
    res.setHeader('Content-Type', 'application/json')
    if (req.method !== 'POST' || req.headers['content-type'] !== 'application/json') {
      res.writeHead(400).end()
      return
    }
    try {
      let raw = ''
      req.setEncoding('utf8')
      for await (const chunk of req) {
        raw += chunk
        if (raw.length > 8192) throw new Error('invalid')
      }
      const { operation, payload } = JSON.parse(raw)
      res.end(JSON.stringify(await rpc(operation, payload)))
    } catch (error) {
      res.writeHead(400).end(JSON.stringify({ message: error.message }))
    }
  })
}
