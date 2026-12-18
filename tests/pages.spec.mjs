import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test, expect } from '@playwright/test'
import { build, preview } from 'vite'

test('Pages serves the production demo under /MyTree/ without a backend', async ({ page }) => {
  const outDir = await mkdtemp(join(tmpdir(), 'mytree-pages-'))
  const config = { build: { outDir }, logLevel: 'error' }
  const env = { NODE_ENV: 'production', VITE_SUPABASE_URL: '', VITE_SUPABASE_PUBLISHABLE_KEY: '' }
  const previous = { ...process.env }
  let server
  try {
    Object.assign(process.env, env)
    await build(config)
    server = await preview({ ...config, base: '/MyTree/', preview: { host: '127.0.0.1', port: 0 } })
    const url = server.resolvedUrls.local[0]
    const errors = []
    const resources = new Set()
    await page.route('**/*', route => {
      const request = route.request()
      if (request.url().startsWith(url) && request.method() === 'GET' && !request.url().includes('/rpc/')) {
        return route.continue()
      }
      return route.abort()
    })
    page.on('requestfailed', request => errors.push(request.url()))
    page.on('pageerror', error => errors.push(error.message))
    page.on('response', response => {
      if (!response.ok()) errors.push(response.url())
      else resources.add(response.request().resourceType())
    })

    await page.goto(url)
    await expect(page.locator('.tree > svg')).toBeVisible()
    await expect(page.locator('button.ornament span').first()).toBeVisible()
    await page.evaluate(() => document.fonts.ready.then(() => undefined))
    expect([...resources]).toEqual(expect.arrayContaining(['script', 'stylesheet', 'font']))
    for (const name of ['Bola 1', 'Abrir sin agitar', 'Desplegar papel']) {
      await page.getByRole('button', { name, exact: true }).click({ timeout: 5000 })
    }
    await expect(page.locator('.letter')).toBeVisible()
    expect(errors).toEqual([])
  } finally {
    for (const key of Object.keys(env)) {
      if (previous[key] === undefined) delete process.env[key]
      else process.env[key] = previous[key]
    }
    await server?.close()
    await rm(outDir, { recursive: true, force: true })
  }
})
