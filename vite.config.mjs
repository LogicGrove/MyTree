import { defineConfig, loadEnv } from 'vite'
import deployment from './deployment.json' with { type: 'json' }
import { attach } from './dev/middleware.mjs'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd())
  const origin = env.VITE_API_URL ?? (mode === 'production' ? deployment.apiOrigin : '')
  if (origin && !/^https:\/\/[a-zA-Z0-9.-]+$/.test(origin) && !/^http:\/\/127\.0\.0\.1:\d+$/.test(origin)) {
    throw new Error('VITE_API_URL debe ser el origen HTTPS de la API, sin ruta ni credenciales.')
  }
  return {
    root: 'src',
    define: { 'import.meta.env.VITE_API_URL': JSON.stringify(origin) },
    envDir: '..',
    base: './',
    build: {
      outDir: '../dist',
      emptyOutDir: true,
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [
              { name: 'three-core', test: /three[/\\]build[/\\]three\.core\.js$/ },
              { name: 'three-renderer', test: /three[/\\]build[/\\]three\.module\.js$/ },
            ],
          },
        },
      },
    },
    plugins: [{
      name: 'local-postgres',
      apply: 'serve',
      async configureServer(server) {
        if (origin) return
        const { database } = await import('./dev/database.mjs')
        const { db, rpc } = await database()
        attach(server, rpc)
        server.httpServer?.once('close', () => db.close())
        console.info('MyTree local: los árboles se borran al reiniciar Vite.')
      },
    }],
  }
})
