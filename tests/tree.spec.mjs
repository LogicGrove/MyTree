import { makeKeys, sealNote } from '../src/vault.ts'
import { test, expect } from '@playwright/test'
import { createServer } from 'vite'
import { database } from '../dev/database.mjs'
import { attach } from '../dev/middleware.mjs'

let server, store
test.beforeAll(async () => {
  store = await database()
  server = await createServer({
    root: 'src',
    configFile: false,
    server: { host: '127.0.0.1', port: 5318, strictPort: true },
    envDir: false,
    define: { 'import.meta.env.VITE_API_URL': '""' },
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
  test.setTimeout(45000)
  await page.goto('/')
  await expect(page.locator('.ornament')).toHaveCount(0)
  await page.getByRole('radio', { name: 'Luna' }).check()
  const design = await page.locator('.tree').getAttribute('data-design')
  expect(design).not.toBe('0')
  await expect(button(page, 'Crear mi árbol')).toBeVisible()
  await button(page, 'Crear mi árbol').click()
  await page.getByLabel('Tu nombre').fill('Nora')
  await button(page, 'Crear árbol').click()
  const invite = await page.getByLabel('Enlace para invitados').inputValue()
  const privateLink = await page.getByLabel('Enlace privado').inputValue()
  const code = invite.split('/').pop()
  expect(invite).toMatch(/\/a\/[A-F0-9]{12}$/)
  expect(privateLink).toContain(`#mi/${code}/`)
  expect(page.url()).toBe(privateLink)
  await page.evaluate(() => { navigator.share = async data => { window.sharedInvite = data } })
  await page.getByRole('button', { name:'Cerrar',exact:true }).click()
  await page.getByRole('button', { name:'Compartir mi árbol',exact:true }).click()
  await button(page, 'Compartir enlace').click()
  expect(await page.evaluate(()=>window.sharedInvite.url)).toBe(invite)
  await expect(button(page, 'Compartir historia personalizada')).toBeEnabled()
  await expect(button(page, 'Descargar historia')).toBeEnabled()
  const story = page.waitForEvent('download')
  await button(page, 'Descargar historia').click()
  expect((await story).suggestedFilename()).toBe('MyTree-historia.png')
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write'])
  await button(page, 'Copiar invitación').click()
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(invite)
  await store.db.query("update mytree_private.trees set opens_at=now()+interval '1 day' where code=$1", [code])

  const guest = await browser.newPage()
  await guest.goto(invite)
  await expect(guest.locator('.tree')).toHaveAttribute('data-design', design)
  await expect(guest.getByRole('heading', { name: /Nora/ })).toBeVisible()
  await button(guest, 'Enviar mensaje').click()
  await button(guest, 'Escribir mensaje').click()
  await guest.getByLabel('Tu nombre').fill('Pepe')
  await guest.getByLabel('Tu mensaje',{exact:true}).fill('Un abrazo')
  await button(guest, 'Colgar en el árbol').click()
  await expect(guest.getByText('¡Mensaje colgado!')).toBeVisible()
  await guest.goto(new URL('/', invite).href)
  await button(guest, 'Tengo un código').click()
  await guest.getByLabel('Código del árbol').fill(code.toLowerCase())
  await button(guest, 'Ver árbol').click()
  await expect(guest.getByText('1 mensaje')).toBeVisible()
  await expect(button(guest, 'Compartir mi árbol')).toHaveCount(0)
  await expect(guest.locator('body')).not.toContainText('Un abrazo')
  await expect(guest.locator('body')).not.toContainText('Pepe')
  await expect(guest.locator('button.ornament')).toHaveCount(0)

  await page.goto(new URL('/', invite).href)
  await button(page, 'Tengo un código').click()
  await page.getByLabel('Código del árbol o enlace').fill(privateLink)
  await button(page, 'Ver árbol').click()
  await expect(page.getByText('1 mensaje')).toBeVisible()
  expect(page.url()).toBe(privateLink)
  await expect(button(page, 'Enviar mensaje')).toHaveCount(0)
  const ball = button(page, 'Bola 1')
  await ball.hover()
  await expect(page.getByRole('tooltip')).toHaveText('De Pepe')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('tooltip')).toHaveCount(0)
  await ball.tap()
  await expect(page.getByRole('dialog')).toContainText('De Pepe')
  await expect(page.getByRole('dialog')).toContainText('25 de diciembre')
  await expect(page.locator('body')).not.toContainText('Un abrazo')
  await button(page, 'Cerrar').click()
  await button(page, 'Compartir mi árbol').click()
  await button(page, 'Eliminar árbol').click()
  await button(page, 'Sí, eliminar').click()
  await expect(button(page, 'Crear mi árbol')).toBeVisible()
  await guest.reload()
  await expect(guest.getByText('Árbol no encontrado')).toBeVisible()
  await guest.close()
})

async function openTree() {
  const { key, d, publicKey } = await makeKeys()
  const { code } = await store.rpc('create', { name: 'Leo', zone: 'UTC', key, publicKey })
  const envelope = await sealNote(publicKey, code, 'ice', { author: 'Lola', message: '¡Feliz <Navidad>!' })
  await store.rpc('send', { code, color: 'ice', envelope })
  await store.db.query('update mytree_private.trees set opens_at=now() where code=$1', [code])
  return { code, key, d }
}

test('guest taps cannot start the reveal after Christmas', async ({ page }) => {
  const { code } = await openTree()
  await page.goto(`/#a/${code}`)
  await page.locator('.ornament').click()
  expect(await page.getByRole('dialog').isVisible()).toBe(false)
  await expect(button(page, 'Enviar mensaje')).toBeVisible()
})

test('guests can visit even when their browser lacks the creator’s time zone', async ({ page }) => {
  const { key, publicKey } = await makeKeys()
  const { code } = await store.rpc('create', { name: 'Leo', zone: 'UTC', key, publicKey })
  await store.db.query(`update mytree_private.trees
    set zone='Region/New_City', opens_at='2099-12-24T11:00:00Z' where code=$1`, [code])
  await page.goto(`/#a/${code}`)
  await expect(page.locator('.intro')).toContainText('25 de diciembre de 2099 · 00:00 (Region/New_City)')
  await expect(button(page, 'Enviar mensaje')).toBeVisible()
})

async function submitWithDelayedReply(page, label) {
  const pending = Promise.withResolvers()
  await page.route('**/rest/v1/rpc/mytree', route => pending.resolve(route), { times: 1 })
  const submit = button(page, label)
  // The original button is re-enabled in finally, even after its dialog has gone.
  await submit.evaluate(element => { window.submitted = element })
  await submit.click()
  const route = await pending.promise
  const response = await route.fetch()
  expect(response.ok()).toBe(true)
  return async () => {
    await route.fulfill({ response })
    await page.waitForFunction(() => !window.submitted.disabled)
  }
}

test('late creation cannot redirect away from another tree', async ({ page }) => {
  const { code } = await openTree()
  await page.goto('/')
  await button(page, 'Crear mi árbol').click()
  await page.getByLabel('Tu nombre').fill('Nora')
  const reply = await submitWithDelayedReply(page, 'Crear árbol')
  await page.evaluate(code => { location.hash = `a/${code}` }, code)
  await expect(button(page, 'Enviar mensaje')).toBeVisible()
  await reply()
  expect(page.url()).toContain(`#a/${code}`)
  await expect(page.getByRole('dialog')).toBeHidden()
})

test('late send cannot replace a different dialog on the same tree', async ({ page }) => {
  const { code } = await openTree()
  await page.goto(`/#a/${code}`)
  await button(page, 'Enviar mensaje').click()
  await button(page, 'Escribir mensaje').click()
  await page.getByLabel('Tu nombre').fill('Nora')
  await page.getByLabel('Tu mensaje',{exact:true}).fill('Feliz año')
  const reply = await submitWithDelayedReply(page, 'Colgar en el árbol')
  await button(page, 'Cerrar').click()
  await button(page, 'Enviar mensaje').click()
  await reply()
  expect(await page.getByRole('dialog').textContent()).toContain('Personaliza tu bola')
})

async function christmas(page) {
  const { code, key, d } = await openTree()
  await page.goto(`/#mi/${code}/${key}.${d}`)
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
  await expect(page.locator('.tree canvas')).toHaveAttribute('data-lighting', 'night')
  await lights.click()
  await expect(lights).toHaveAttribute('aria-pressed', 'false')
  await expect(page.locator('.tree canvas')).toHaveAttribute('data-lighting', 'day')
})

async function trialWithNote(page) {
  await page.goto('/')
  await page.locator('#trial').click()
  await page.getByLabel('Tu nombre').fill('Nora')
  await page.locator('form button').click()
  await page.locator('#send').click()
  await button(page, 'Escribir mensaje').click()
  await page.getByLabel('Tu mensaje',{exact:true}).fill('¡A casa por Navidad!')
  await button(page, 'Colgar en el árbol').click()
  await button(page, 'Bola 1').click()
  await expect(page.locator('progress')).toBeVisible()
}

test('trial uses real reveal steps even with portrait lock and fast samples', async ({ page }) => {
  await page.addInitScript(() => {
    window.pulses = []
    navigator.vibrate = n => { window.pulses.push(n); return true }
    window.DeviceMotionEvent = { requestPermission: async () => 'granted' }
  })
  await trialWithNote(page)
  await page.evaluate(() => {
    window.sample = (timeStamp, x, y = 0, z = 9.8) => {
      const evt = new Event('devicemotion')
      Object.defineProperty(evt, 'timeStamp', { value: timeStamp })
      Object.assign(evt, { accelerationIncludingGravity: { x, y, z } })
      window.dispatchEvent(evt)
    }
    for (let i=0; i<60; i++) window.sample(i*10, Math.sin(i)*.2)
  })
  expect(await page.locator('progress').evaluate(p => p.value)).toBe(0)
  await page.evaluate(() => {
    // At 100 Hz adjacent samples differ by less than 4 m/s².
    for (let i=0; i<350; i++) window.sample(600+i*10, 10*Math.sin(i*.25))
  })
  await expect(page.locator('.folded')).toBeVisible()
  await expect(page.locator('.letter')).toHaveCount(0)
  const pulses = await page.evaluate(() => window.pulses.filter(n => n > 0))
  expect(pulses.length).toBeGreaterThan(3)
  expect(pulses.at(-1)).toBeGreaterThan(pulses[0])
  await page.evaluate(() => {
    for (let i=0; i<10; i++) window.sample(4200+i*50,-9.6,0,1)
  })
  await expect(page.locator('.letter')).toHaveText('¡A casa por Navidad!')
  expect(page.viewportSize().height).toBeGreaterThan(page.viewportSize().width)
})

test('motion denial is visible and does not block the manual trial', async ({ page }) => {
  await page.addInitScript(() => {
    window.DeviceMotionEvent = { requestPermission: async () => 'denied' }
    navigator.vibrate = undefined
  })
  await trialWithNote(page)
  await expect(page.locator('#motion')).toContainText('permiso')
  await button(page, 'Abrir sin agitar').click()
  await button(page, 'Desplegar papel').click()
  await expect(page.locator('.letter')).toHaveText('¡A casa por Navidad!')
})

test('switch back to ambient lights after a manual override', async ({ page }) => {
  await page.addInitScript(() => {
    window.AmbientLightSensor = class extends EventTarget {
      start() { window.light = this; this.read(8) }
      read(lux) { this.illuminance = lux; this.dispatchEvent(new Event('reading')) }
      stop() {}
    }
  })
  await page.goto('/')
  const lights = button(page, 'Luces de Navidad')
  await expect(lights).toHaveAttribute('aria-pressed', 'true')
  await page.evaluate(() => window.light.read(32))
  await expect(lights).toHaveAttribute('aria-pressed', 'true')
  await lights.click()
  await page.evaluate(() => window.light.read(5))
  await expect(lights).toHaveAttribute('aria-pressed', 'false')
  await button(page, 'Cómo funciona').click()
  await expect(button(page, 'Usar luz ambiental')).toBeVisible()
  await button(page, 'Usar luz ambiental').click()
  await expect(lights).toHaveAttribute('aria-pressed', 'true')
  await page.evaluate(() => window.light.read(90))
  await expect(lights).toHaveAttribute('aria-pressed', 'false')
})


test('silent sensors show guidance and the closed ball ignores later motion', async ({ page }) => {
  await page.addInitScript(() => {
    window.pulses = []
    navigator.vibrate = n => window.pulses.push(n)
    window.DeviceMotionEvent = { requestPermission: async () => 'granted' }
  })
  await trialWithNote(page)
  await expect(page.locator('#motion')).toContainText('No llegan datos')
  await button(page, 'Cerrar').click()
  await expect(page.locator('progress')).toHaveCount(0)
  await page.evaluate(() => {
    for (let i=0; i<15; i++) {
      const evt = new Event('devicemotion')
      Object.defineProperty(evt, 'timeStamp', { value: i*140 })
      Object.assign(evt, { acceleration: { x: i%2 ? 15 : -15, y: 0, z: 0 } })
      window.dispatchEvent(evt)
    }
  })
  expect(await page.evaluate(() => window.pulses)).toEqual([])
  await expect(page.getByRole('dialog')).toBeHidden()
})

test('landscape gives a direct option and a failed vibration cannot block opening', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 })
  await page.addInitScript(() => {
    window.DeviceMotionEvent = { requestPermission: async () => 'granted' }
    navigator.vibrate = () => { throw new Error('Unsupported') }
  })
  await trialWithNote(page)
  await page.evaluate(() => {
    for (let i=0; i<15; i++) {
      const evt = new Event('devicemotion')
      Object.defineProperty(evt, 'timeStamp', { value: i*140 })
      Object.assign(evt, { accelerationIncludingGravity: { x: null, y: null, z: null },
        acceleration: { x: i%2 ? 15 : -15, y: 0, z: 0 } })
      window.dispatchEvent(evt)
    }
  })
  await expect(page.locator('.unwrap p')).toContainText('Ya estás en horizontal')
  await button(page, 'Desplegar papel').click()
  await expect(page.locator('.letter')).toHaveText('¡A casa por Navidad!')
})

test.describe('automatic lighting without reliable sensor readings', () => {
  test.use({ timezoneId: 'Europe/Madrid' })

  test('local schedule changes while visible, pauses when hidden and respects manual overrides', async ({ page }) => {
    await page.clock.install({ time: new Date('2026-12-19T18:55:00+01:00') })
    await page.addInitScript(() => { window.AmbientLightSensor = undefined })
    await page.goto('/')
    const lights = button(page, 'Luces de Navidad')
    await expect(lights).toHaveAttribute('aria-pressed', 'false')
    await page.clock.fastForward('10:00')
    await expect(lights).toHaveAttribute('aria-pressed', 'true')
    await expect(page.locator('body')).toHaveClass(/night/)
    await lights.click()
    await expect(lights).toHaveAttribute('aria-pressed', 'false')
    await button(page, 'Cómo funciona').click()
    await button(page, 'Usar horario automático').click()
    await expect(page.locator('#light-info')).toContainText('19:00')
    await expect(lights).toHaveAttribute('aria-pressed', 'true')
    const visibility = hidden => page.evaluate(value => {
      Object.defineProperty(document, 'hidden', { value, configurable: true })
      document.dispatchEvent(new Event('visibilitychange'))
    }, hidden)
    await visibility(true)
    await page.clock.fastForward('13:00:00')
    await expect(lights).toHaveAttribute('aria-pressed', 'true')
    await visibility(false)
    await expect(lights).toHaveAttribute('aria-pressed', 'false')
  })

  test('valid lux supersedes the schedule and a sensor error restores it', async ({ page }) => {
    await page.clock.install({ time: new Date('2026-12-19T22:00:00+01:00') })
    await page.addInitScript(() => {
      window.AmbientLightSensor = class extends EventTarget {
        start() { window.light = this }
        read(lux) { this.illuminance = lux; this.dispatchEvent(new Event('reading')) }
        stop() {}
      }
    })
    await page.goto('/')
    const lights = button(page, 'Luces de Navidad')
    await expect(lights).toHaveAttribute('aria-pressed', 'true')
    await button(page, 'Cómo funciona').click()
    await page.evaluate(() => window.light.read(NaN))
    await expect(page.locator('#light-info')).toContainText('19:00')
    await page.evaluate(() => window.light.read(90))
    await expect(lights).toHaveAttribute('aria-pressed', 'false')
    await expect(page.locator('#light-info')).toContainText('90 lux')
    await page.evaluate(() => {
      window.light.dispatchEvent(new Event('error'))
      window.light.read(120)
    })
    await expect(page.locator('#light-info')).toContainText('19:00')
    await expect(lights).toHaveAttribute('aria-pressed', 'true')
  })
})

test('account recovers the private key in a fresh session without sending note text or password', async ({page,browser}) => {
  test.setTimeout(55000)
  const calls = []
  const watch = p => p.on('request', req => {
    if (req.url().endsWith('/rpc/mytree') && req.method() === 'POST') calls.push(req.postDataJSON())
  })
  const password = crypto.randomUUID()
  const name = 'abeto_' + password.slice(0,8)
  const fillAccount = async p => {
    await p.getByLabel('Usuario', { exact:true }).fill(name)
    await p.getByLabel('Contraseña', { exact:true }).fill(password)
  }
  watch(page)
  await page.goto('/')
  await button(page, 'Crear mi árbol').click()
  await page.getByLabel('Tu nombre').fill('Nieve')
  await fillAccount(page)
  await button(page, 'Crear árbol').click()
  const invite = await page.locator('#invite').inputValue()
  const privateLink = await page.locator('#private').inputValue()
  const code = invite.split('/').pop()
  const d = privateLink.split('.').pop()
  expect(page.url()).toMatch(/#cuenta$/)
  await page.locator('#logout').click()
  await expect(page.locator('#login')).toBeVisible()
  const guest = await browser.newPage()
  watch(guest)
  await guest.goto(invite)
  await guest.locator('#send').click()
  await button(guest, 'Escribir mensaje').click()
  await guest.getByLabel('Tu nombre').fill('Inés')
  await guest.getByLabel('Tu mensaje',{exact:true}).fill('Recuerdo de invierno <b>🤍</b>')
  await button(guest, 'Colgar en el árbol').click()
  await expect(guest.getByText('¡Mensaje colgado!')).toBeVisible()
  await guest.close()
  await store.db.query('update mytree_private.trees set opens_at=now() where code=$1', [code])
  const owner = await browser.newPage()
  watch(owner)
  await owner.goto(new URL('/', invite).href)
  await owner.locator('#login').click()
  await fillAccount(owner)
  await button(owner, 'Entrar').click()
  await button(owner, 'Bola 1').click()
  await expect(owner.locator('.sender-name')).toHaveText('De Inés')
  await button(owner, 'Abrir sin agitar').click()
  await button(owner, 'Desplegar papel').click()
  await expect(owner.locator('.letter')).toHaveText('Recuerdo de invierno <b>🤍</b>')
  expect(await owner.locator('.letter b').count()).toBe(0)
  expect(calls.map(x=>x.operation)).toEqual(expect.arrayContaining(['create','login','send','read']))
  for (const secret of [d, password, 'Inés', 'Recuerdo de invierno']) {
    expect(JSON.stringify(calls).includes(secret)).toBe(false)
    expect(await owner.evaluate(s => JSON.stringify(localStorage).includes(s), secret)).toBe(false)
  }
  await owner.close()
})


test('mobile guest invitation shows the tree, two actions and a persistent ornament before writing', async ({page}) => {
  const {code} = await openTree()
  await page.goto('/#a/'+code)
  await expect(button(page,'Enviar mensaje')).toBeVisible()
  await expect(page.getByRole('link',{name:'Crear mi árbol'})).toBeVisible()
  await expect(page.locator('header button:visible, .view-tools button:visible')).toHaveCount(0)
  const tree = page.locator('.tree canvas')
  await expect(tree).toBeVisible()
  expect((await tree.boundingBox()).height).toBeGreaterThan(500)
  expect(await page.evaluate(()=>document.documentElement.scrollHeight)).toBeLessThanOrEqual(844)
  const background = page.locator('#landscape')
  await expect(background).toHaveAttribute('data-palette','ice')
  const drift = () => background.evaluate(el => el.style.getPropertyValue('--drift-x'))
  const original = await drift()
  await tree.press('ArrowRight')
  await expect.poll(drift).not.toBe(original)
  await button(page,'Enviar mensaje').click()
  await expect(page.getByLabel('Tu mensaje',{exact:true})).toHaveCount(0)
  await page.getByLabel('Gota',{exact:true}).check()
  await page.getByLabel('Ondas',{exact:true}).check()
  await page.getByLabel('Mate',{exact:true}).check()
  await page.getByLabel('Dorado',{exact:true}).check()
  await button(page,'Escribir mensaje').click()
  await page.getByLabel('Tu nombre').fill('Nieve')
  await page.getByLabel('Tu mensaje',{exact:true}).fill('¡Feliz Navidad!')
  await button(page,'Editar bola').click()
  await expect(page.getByLabel('Gota',{exact:true})).toBeChecked()
  await button(page,'Escribir mensaje').click()
  await expect(page.getByLabel('Tu mensaje',{exact:true})).toHaveValue('¡Feliz Navidad!')
  await button(page,'Colgar en el árbol').click()
  await expect(page.getByText('¡Mensaje colgado!')).toBeVisible()
  await expect(background).toHaveAttribute('data-palette','gold ice')
  await expect(page.getByRole('dialog').getByRole('link',{name:'Crear mi árbol'})).toBeVisible()
  await page.reload()
  await expect(page.locator('.tree .ornament.gold[data-ornament="26"]')).toHaveCount(1)
  await page.getByRole('link',{name:'Crear mi árbol'}).click()
  await expect(button(page,'Crear mi árbol')).toBeVisible()
  expect((await store.rpc('view',{code})).items).toHaveLength(2)
})

test('gradient uses every ornament color without loading a photograph', async ({page}) => {
  const scenery = []
  page.on('request', request => {
    if (/\.(hdr|exr|webp)(?:\?|$)/i.test(request.url())) scenery.push(request.url())
  })
  const { key, publicKey } = await makeKeys()
  const { code } = await store.rpc('create', { name: 'Leo', zone: 'UTC', key, publicKey })
  const background = page.locator('#landscape')
  await page.goto('/#a/'+code)
  await expect(button(page,'Enviar mensaje')).toBeVisible()
  await expect(background).toHaveAttribute('data-palette','tree')
  for (const color of [...Array(12).fill('ruby'),'rose','ice','gold']) {
    const envelope = await sealNote(publicKey, code, color, { author: 'Lola', message: '¡Feliz Navidad!' })
    await store.rpc('send', { code, color, envelope })
  }
  await page.reload()
  await expect(page.locator('.tree .ornament')).toHaveCount(12)
  await expect(background).toHaveAttribute('data-palette','ruby gold ice rose')
  expect(await background.evaluate(el => getComputedStyle(el).backgroundImage)).toContain('radial-gradient')
  expect(scenery).toEqual([])
})

test('legacy ornaments keep names private until Christmas and support keyboard focus', async ({page}) => {
  const { CompactEncrypt } = await import('jose')
  const { key, d, publicKey } = await makeKeys()
  const [x,y] = publicKey.split('.')
  const { code } = await store.rpc('create', { name: 'Leo', zone: 'UTC', key, publicKey })
  const color = 'ruby'
  const note = { author: 'Lola <b>🤍</b>', message: 'Carta antigua', code, color }
  const envelope = await new CompactEncrypt(new TextEncoder().encode(JSON.stringify(note)))
    .setProtectedHeader({ alg: 'ECDH-ES', enc: 'A256GCM' }).encrypt({ kty:'EC', crv:'P-256', x, y })
  await store.rpc('send', { code, color, envelope })
  await store.db.query("update mytree_private.trees set opens_at=now()+interval '1 day' where code=$1", [code])
  const calls = []
  page.on('request', req => { if (req.method()==='POST') calls.push(req.postDataJSON().operation) })
  await page.goto('/#mi/'+code+'/'+key+'.'+d)
  const ball = button(page, 'Bola 1')
  await ball.tap()
  await expect(page.locator('.sender-name')).toHaveText('Descubrirás el nombre en Navidad')
  expect(calls).not.toContain('read')
  await button(page, 'Cerrar').click()
  await store.db.query('update mytree_private.trees set opens_at=now() where code=$1', [code])
  await button(page, 'Actualizar').click()
  await expect(page.locator('.intro')).toContainText('Toca una bola')
  await page.keyboard.press('Tab')
  await ball.focus()
  await expect(page.getByRole('tooltip')).toHaveText('De '+note.author)
  await expect(page.locator('#sender-tip b')).toHaveCount(0)
  await expect(page.locator('body')).not.toContainText(note.message)
})
