import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test, expect } from '@playwright/test'
import { build, preview } from 'vite'

async function withBuild(apiOrigin, run) {
  const outDir = await mkdtemp(join(tmpdir(), 'mytree-pages-'))
  const config = { build: { outDir }, logLevel: 'error' }
  const env = { NODE_ENV: 'production', VITE_API_URL: apiOrigin }
  const previous = { ...process.env }
  let server
  try {
    Object.assign(process.env, env)
    await build(config)
    server = await preview({ ...config, base: '/MyTree/', preview: { host: '127.0.0.1', port: 0 } })
    await run(server.resolvedUrls.local[0])
  } finally {
    for (const key of Object.keys(env)) {
      if (previous[key] === undefined) delete process.env[key]
      else process.env[key] = previous[key]
    }
    await server?.close()
    await rm(outDir, { recursive: true, force: true })
  }
}

test('Pages starts empty and saves a personal test with a two-step reveal without network requests', async ({ page }) => {
  await withBuild('', async url => {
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
    await expect(page.locator('.ornament')).toHaveCount(0)
    await page.evaluate(() => document.fonts.ready.then(() => undefined))
    expect([...resources]).toEqual(expect.arrayContaining(['script', 'stylesheet', 'font']))
    await page.getByRole('radio', { name: 'Lila' }).check()
    await page.getByRole('radio', { name: 'Luna' }).check()
    const design = await page.locator('.tree').getAttribute('data-design')
    expect(design).not.toBe('0')
    await page.locator('#trial').click()
    await page.getByLabel('Tu nombre').fill('Luz')
    await page.locator('form button').click()
    await expect(page.getByText('0 mensajes')).toBeVisible()
    await expect(page.locator('#links')).toHaveCount(0)
    await page.locator('#send').click()
    await page.getByLabel('Tu mensaje').fill('Mi nota <b>sin etiquetas</b>')
    await page.getByLabel('Azul', { exact: true }).check()
    await page.locator('form button').click()
    await page.reload()
    await expect(page.locator('.tree')).toHaveAttribute('data-design', design)
    await expect(page.locator('button.ornament.ice')).toHaveCount(1)
    await page.getByRole('button', { name: 'Bola 1' }).click()
    await expect(page.getByRole('heading', { name: 'Agita el móvil' })).toBeVisible()
    await expect(page.locator('.letter')).toHaveCount(0)
    await page.getByRole('button', { name: 'Abrir sin agitar' }).click()
    await expect(page.locator('.folded')).toBeVisible()
    await expect(page.locator('.letter')).toHaveCount(0)
    await page.getByRole('button', { name: 'Desplegar papel' }).click()
    await expect(page.locator('.letter')).toHaveText('Mi nota <b>sin etiquetas</b>')
    await page.locator('#remove').click()
    await page.locator('form button').click()
    await expect(page.getByText('0 mensajes')).toBeVisible()
    await page.locator('#delete').click()
    await page.locator('form button').click()
    await expect(page.locator('#trial')).toBeVisible()
    expect(errors).toEqual([])
  })
})

test('Pages calls the configured HTTPS API and keeps both links under /MyTree/', async ({ page }) => {
  await withBuild('https://mytree.example.org', async home => {
    const calls = []
    const access = { code: 'ABCDEF123456', key: '00000000-0000-4000-8000-000000000001' }
    await page.route('https://mytree.example.org/rest/v1/rpc/mytree', async route => {
      const request = route.request()
      const { operation } = request.postDataJSON()
      calls.push(operation)
      expect(request.headers()).not.toHaveProperty('apikey')
      await route.fulfill({ json: operation === 'create' ? access : {
        name: 'Luz', items: [], opensAt: '2026-12-25T00:00:00Z', zone: 'UTC', open: false,
      } })
    })
    await page.goto(home)
    await page.locator('#create').click({ timeout: 3500 })
    await page.getByLabel('Tu nombre').fill('Luz')
    await page.getByRole('button', { name: 'Crear árbol', exact: true }).click()
    await expect(page.locator('#invite')).toHaveValue(home + '#a/' + access.code)
    await expect(page.locator('#private')).toHaveValue(home + '#mi/' + access.code + '/' + access.key)
    await expect(page.locator('h1')).toContainText('Luz')
    expect(calls).toEqual(['create', 'view'])
  })
})
