import { test, expect } from '@playwright/test'
import { createServer } from 'vite'
import { database } from '../dev/database.mjs'
import { attach } from '../dev/middleware.mjs'

let server, store
test.beforeAll(async () => {
  store = await database()
  server = await createServer({
    configFile: false,
    server: { host: '127.0.0.1', port: 5318, strictPort: true },
    envDir: false,
    define: { 'import.meta.env.VITE_SUPABASE_URL': '""', 'import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY': '""' },
    plugins: [{
      name: 'test-db',
      configureServer(vite) { attach(vite, store.rpc) },
    }],
  })
  await server.listen()
})
test.afterAll(async () => {
  await server?.close()
  await store?.db.close()
})

const button = (page, name) => page.getByRole('button', { name, exact: true })
test('two sessions: invite by link or code, send a sealed note and delete the tree', async ({ page, browser }) => {
  await page.goto('/')
  await expect(button(page, 'Crear mi árbol')).toBeVisible()
  await button(page, 'Crear mi árbol').click()
  await page.getByLabel('Tu nombre').fill('Nora')
  await button(page, 'Crear árbol').click()
  const invite = await page.getByLabel('Enlace para invitados').inputValue()
  const privateLink = await page.getByLabel('Enlace privado').inputValue()
  const code = invite.split('/').pop()
  expect(invite).toMatch(/\/#a\/[A-F0-9]{12}$/)
  expect(privateLink).toContain(`#mi/${code}/`)
  expect(page.url()).toBe(privateLink)
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write'])
  await button(page, 'Copiar invitación').click()
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(invite)
  await store.db.query("update mytree_private.trees set opens_at=now()+interval '1 day' where code=$1", [code])

  const guest = await browser.newPage()
  await guest.goto(invite)
  await expect(guest.getByRole('heading', { name: /Nora/ })).toBeVisible()
  await button(guest, 'Dejar un mensaje').click()
  await guest.getByLabel('Tu nombre').fill('Pepe')
  await guest.getByLabel('Tu mensaje').fill('Un abrazo')
  await button(guest, 'Colgar en el árbol').click()
  await expect(guest.getByText('¡Mensaje colgado!')).toBeVisible()
  await guest.goto(new URL('/', invite).href)
  await button(guest, 'Tengo un código').click()
  await guest.getByLabel('Código del árbol').fill(code.toLowerCase())
  await button(guest, 'Ver árbol').click()
  await expect(guest.getByText('1 mensaje')).toBeVisible()
  await expect(button(guest, 'Mis enlaces')).toHaveCount(0)
  await expect(guest.locator('body')).not.toContainText('Un abrazo')

  await page.reload()
  await expect(page.getByText('1 mensaje')).toBeVisible()
  await expect(button(page, 'Dejar un mensaje')).toHaveCount(0)
  await button(page, 'Bola 1').click()
  await expect(page.getByRole('dialog')).toContainText('25 de diciembre')
  await expect(page.locator('body')).not.toContainText('Un abrazo')
  await button(page, 'Cerrar').click()
  await button(page, 'Mis enlaces').click()
  await button(page, 'Eliminar árbol').click()
  await button(page, 'Sí, eliminar').click()
  await expect(button(page, 'Crear mi árbol')).toBeVisible()
  await guest.reload()
  await expect(guest.getByText('Árbol no encontrado')).toBeVisible()
  await guest.close()
})
