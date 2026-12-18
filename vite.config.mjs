import { defineConfig, loadEnv } from 'vite'
import { attach } from './dev/middleware.mjs'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd())
  const url = env.VITE_SUPABASE_URL
  const key = env.VITE_SUPABASE_PUBLISHABLE_KEY
  if ((url || key) && (!/^https:\/\/[\w.-]+\/?$/.test(url) || !/^sb_publishable_[\w-]+$/.test(key))) {
    throw new Error('Configura VITE_SUPABASE_URL (https://…) y VITE_SUPABASE_PUBLISHABLE_KEY (sb_publishable_…) o deja ambas vacías.')
  }
  return {
    root: 'src',
    envDir: '..',
    base: './',
    build: { outDir: '../dist', emptyOutDir: true },
    plugins: [{
      name: 'local-postgres',
      apply: 'serve',
      async configureServer(server) {
        if (env.VITE_SUPABASE_URL || env.VITE_SUPABASE_PUBLISHABLE_KEY) return
        const { database } = await import('./dev/database.mjs')
        const { db, rpc } = await database()
        attach(server, rpc)
        server.httpServer?.once('close', () => db.close())
        console.info('MyTree local: los árboles se borran al reiniciar Vite.')
      },
    }],
  }
})
