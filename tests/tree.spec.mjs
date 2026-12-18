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

async function christmas(page) {
  const { code, key } = await store.rpc('create', { name: 'Leo', zone: 'UTC' })
  await store.rpc('send', { code, color: 'ice', author: 'Lola', message: '¡Feliz <Navidad>!' })
  await store.db.query('update mytree_private.trees set opens_at=now() where code=$1', [code])
  await page.goto(`/#mi/${code}/${key}`)
  await button(page, 'Bola 1').click()
  await expect(page.getByRole('dialog')).toContainText('Agita')
  return code
}

test('touch fallback keeps note folded until requested and allows confirmed removal', async ({ page }) => {
  await page.addInitScript(() => { window.DeviceMotionEvent = undefined })
  const code = await christmas(page)
  await button(page, 'Abrir sin agitar').click()
  await expect(page.getByRole('dialog')).toContainText('horizontal')
  await expect(page.locator('body')).not.toContainText('Lola')
  await button(page, 'Desplegar papel').click()
  await expect(page.getByText('¡Feliz <Navidad>!')).toBeVisible()
  await expect(page.getByRole('dialog')).toContainText('Lola')
  await button(page, 'Eliminar mensaje').click()
  await button(page, 'Sí, eliminar').click()
  await expect(page.getByText('0 mensajes')).toBeVisible()
  expect((await store.rpc('view', { code })).items).toEqual([])
})

test('shaking builds vibration, then landscape reveals the note', async ({ page }) => {
  await page.addInitScript(() => {
    window.pulses = []
    navigator.vibrate = n => window.pulses.push(n)
    window.DeviceMotionEvent = { requestPermission: async () => 'granted' }
  })
  await christmas(page)
  await page.evaluate(async () => {
    for (let i = 0; i < 16; i++) {
      const event = new Event('devicemotion')
      Object.assign(event, { accelerationIncludingGravity: { x: (i % 2 ? -1 : 1) * (6+i), y: 0, z: 9.8 } })
      window.dispatchEvent(event)
      await new Promise(resolve => setTimeout(resolve, 100))
    }
  })
  await expect(button(page, 'Desplegar papel')).toBeVisible()
  const pulses = await page.evaluate(() => window.pulses.filter(n => n > 0))
  expect(pulses.at(-1)).toBeGreaterThan(pulses[0])
  await expect(page.locator('body')).not.toContainText('Lola')
  await page.setViewportSize({ width: 844, height: 390 })
  await expect(page.getByText('¡Feliz <Navidad>!')).toBeVisible()
})

test('low light turns on the lights and the manual switch overrides it', async ({ page }) => {
  await page.addInitScript(() => {
    window.AmbientLightSensor = class extends EventTarget {
      illuminance = 5
      start() { this.dispatchEvent(new Event('reading')) }
      stop() {}
    }
  })
  await page.goto('/')
  const lights = button(page, 'Luces de Navidad')
  await expect(lights).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.halo').first()).toHaveCSS('opacity', '1')
  await lights.click()
  await expect(lights).toHaveAttribute('aria-pressed', 'false')
  await expect(page.locator('.halo').first()).toHaveCSS('opacity', '0')
})
