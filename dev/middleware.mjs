import { endpoint, handler } from '../server/http.mjs'

export function attach(server, rpc) {
  const handle = handler(rpc)
  server.middlewares.use((req, res, next) => {
    if (req.url === endpoint || req.url?.startsWith('/a/')) return handle(req, res)
    next()
  })
}

