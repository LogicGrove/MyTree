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
    await expect(page.locator('.tree > canvas')).toBeVisible({ timeout: 15000 })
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
    await page.getByLabel('Azul', { exact: true }).check()
    await page.getByRole('button',{name:'Escribir mensaje'}).click()
    await page.getByLabel('Tu mensaje',{exact:true}).fill('Mi nota <b>sin etiquetas</b>')
    await page.getByRole('button',{name:'Colgar en el árbol'}).click()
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

test('Pages shares the public preview and keeps the private key under /MyTree/', async ({ page }) => {
  await withBuild('https://mytree.example.org', async home => {
    const calls = []
    const access = { code: 'ABCDEF123456' }
    let input
    await page.route('https://mytree.example.org/ready', route => route.fulfill({ json: { ready: true } }))
    await page.route('https://mytree.example.org/rest/v1/rpc/mytree', async route => {
      const request = route.request()
      const { operation, payload } = request.postDataJSON()
      if (operation === 'create') input = payload
      expect(payload).not.toHaveProperty('d')
      calls.push(operation)
      expect(request.headers()).not.toHaveProperty('apikey')
      await route.fulfill({ json: operation === 'create' ? access : {
        name: 'Luz', publicKey: input.publicKey, design: 0, items: [], opensAt: '2026-12-25T00:00:00Z', zone: 'UTC', open: false,
      } })
    })
    await page.goto(home)
    await page.locator('#create').click({ timeout: 10000 })
    await page.getByLabel('Tu nombre').fill('Luz')
    await page.getByRole('button', { name: 'Crear árbol', exact: true }).click()
    await expect(page.locator('#invite')).toHaveValue('https://mytree.example.org/a/' + access.code)
    expect((await page.locator('#private').inputValue()).startsWith(home + '#mi/' + access.code + '/' + input.key + '.')).toBe(true)
    await expect(page.locator('h1')).toContainText('Luz')
    expect(calls).toEqual(['create', 'view'])
  })
})

test('3D view rotates and zooms at fixed eye height', async ({ page }) => {
  await withBuild('', async url => {
    await page.goto(url)
    const canvas = page.locator('.tree > canvas')
    await expect(canvas).toBeVisible({ timeout: 15000 })
    await canvas.focus()
    const initial = await canvas.getAttribute('data-azimuth')
    await canvas.press('ArrowRight')
    await expect(canvas).not.toHaveAttribute('data-azimuth', initial)
    await page.getByRole('button', { name: 'Acercar' }).click()
    await expect.poll(async () => Number(await canvas.getAttribute('data-zoom'))).toBeGreaterThan(1)
    await expect(page.locator('.panel')).toBeHidden()
    const viewport = page.viewportSize()
    await expect.poll(async () => (await canvas.boundingBox()).width).toBe(viewport.width)
    await expect.poll(async () => (await canvas.boundingBox()).height).toBe(viewport.height)
    await canvas.evaluate(el => {
      for (let i=0;i<25;i++) el.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' }))
    })
    await expect(canvas).toHaveAttribute('data-eye-height','3.35')
    await canvas.evaluate(el => {
      for (let i=0;i<25;i++) el.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp' }))
    })
    await expect(canvas).toHaveAttribute('data-eye-height','3.35')
    expect(Number(await canvas.getAttribute('data-elevation'))).toBeLessThan(12)
    await page.getByRole('button', { name: 'Centrar árbol' }).click()
    await expect(canvas).toHaveAttribute('data-zoom','1.00')
    await expect(canvas).toHaveAttribute('data-azimuth',initial)
    await expect(page.locator('.panel')).toBeVisible()
  })
})

test('without WebGL the original illustrated editor remains usable', async ({ page }) => {
  await page.addInitScript(() => {
    const context = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function(type,...args) {
      return type === 'webgl2' ? null : context.call(this,type,...args)
    }
  })
  await withBuild('', async url => {
    await page.goto(url)
    await expect(page.locator('.tree > svg')).toBeVisible()
    await page.locator('#trial').click()
    await expect(page.getByLabel('Tu nombre')).toBeVisible()
  })
})

test('dragging a ball rotates the tree, pinch zooms, and pagination brings the next note into view', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('MyTree:trial:v1', JSON.stringify({
      name:'Nora', design:0, items:Array.from({ length:13 }, (_,i) => ({
        id:String(i), author:'Nora', color:'ruby', message:'Nota '+(i+1),
      })),
    }))
  })
  await withBuild('', async url => {
    await page.goto(url + '#prueba')
    const canvas = page.locator('.tree > canvas')
    const first = page.getByRole('button', { name:'Bola 1', exact:true })
    const { x, y, width, height } = await first.boundingBox()
    await page.mouse.move(x+width/2, y+height/2)
    await page.mouse.down()
    await page.mouse.move(x+width/2+100, y+height/2, { steps:4 })
    await page.mouse.up()
    await expect(canvas).not.toHaveAttribute('data-azimuth','0')
    await expect(page.getByRole('dialog')).toHaveCount(0)

    const box = await canvas.boundingBox()
    const cdp = await page.context().newCDPSession(page)
    const pinch = (type,d) => cdp.send('Input.dispatchTouchEvent', {
      type, touchPoints: d ? [-d,d].map(offset=>({ x:box.x+box.width/2+offset, y:box.y+box.height/2 })) : [],
    })
    await pinch('touchStart',32)
    await pinch('touchMove',53)
    await pinch('touchMove',68)
    await pinch('touchEnd',0)
    await expect.poll(async () => Number(await canvas.getAttribute('data-zoom'))).toBeGreaterThan(1.7)
    await expect(page.locator('.panel')).toBeHidden()
    await expect.poll(async () => (await canvas.boundingBox()).width).toBe(page.viewportSize().width)
    await page.getByRole('button', { name:'Salir de la vista ampliada' }).click()
    await expect(page.locator('.panel')).toBeVisible()
    await expect(canvas).toHaveAttribute('data-zoom','1.00')
    await page.getByRole('button', { name:'Siguiente', exact:true }).click()
    await expect(canvas).toHaveAttribute('data-zoom','1.00')
    await expect(first).toBeVisible()
    await first.click()
    await expect(page.locator('.orbit canvas')).toBeVisible()
    await page.locator('#skip').click()
    await page.locator('#unfold').click()
    await expect(page.locator('.letter')).toHaveText('Nota 13')
    await page.locator('.close').click()
    await page.setViewportSize({width:665, height:360})
    await page.getByRole('button', { name:'Ampliar vista', exact:true }).click()
    await expect.poll(async () => (await canvas.boundingBox()).width).toBe(665)
    await page.keyboard.press('Escape')
    await expect(page.locator('.panel')).toBeVisible()
  })
})

test('immersive zoom returns to the editor and gradient background respects reduced motion', async ({ page }) => {
  await withBuild('', async url => {
    await page.setViewportSize({width:360,height:660})
    await page.goto(url)
    const canvas=page.locator('.tree canvas')
    await expect(canvas).toBeVisible()
    const background=page.locator('#landscape')
    const position=()=>background.evaluate(el=>el.style.getPropertyValue('--drift-x'))
    const start=await position()
    const turn=()=>canvas.evaluate(el=>el.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight'})))
    await turn()
    await expect.poll(position).not.toBe(start)

    await page.getByRole('button',{name:'Acercar'}).click()
    await expect(page.locator('.panel')).toBeHidden()
    await expect.poll(async ()=>await canvas.boundingBox()).toMatchObject({x:0,y:0,width:360,height:660})
    await page.getByRole('button',{name:'Acercar'}).click()
    await expect.poll(async()=>Number(await canvas.getAttribute('data-zoom'))).toBeGreaterThan(1.5)
    await page.getByRole('button',{name:'Alejar'}).click()
    await page.getByRole('button',{name:'Alejar'}).click()
    await expect(page.locator('.panel')).toBeVisible()
    await expect(canvas).toHaveAttribute('data-zoom','1.00')

    await page.getByRole('button',{name:'Ampliar vista',exact:true}).click()
    await page.getByRole('button',{name:'Acercar'}).click()
    await page.getByRole('button',{name:'Centrar árbol'}).click()
    await expect(page.locator('.panel')).toBeHidden()
    await page.getByRole('button',{name:'Salir de la vista ampliada'}).click()
    await expect(page.locator('.panel')).toBeVisible()
    await expect(canvas).toHaveAttribute('data-zoom','1.00')

    await canvas.hover()
    await page.mouse.wheel(0,-150)
    await expect(page.locator('.panel')).toBeHidden()
    await page.keyboard.press('Escape')
    await expect(page.locator('.panel')).toBeVisible()

    await page.emulateMedia({reducedMotion:'reduce'})
    await expect.poll(position).toBe('0%')
    await turn()
    await expect(canvas).not.toHaveAttribute('data-azimuth','0')
    expect(await position()).toBe('0%')

  })
})

test('unavailable database leaves the local trial usable and hides account actions', async ({page}) => {
  await withBuild('https://mytree.example.org', async home => {
    await page.route('https://mytree.example.org/ready', route => route.fulfill({ json: { ready: false } }))
    const checked = page.waitForResponse('https://mytree.example.org/ready')
    await page.goto(home)
    await checked
    await expect(page.locator('#create')).toHaveCount(0)
    await expect(page.locator('#join')).toBeHidden()
    await page.locator('#trial').click()
    await expect(page.getByLabel('Tu nombre')).toBeVisible()
  })
})


test('fast flick coasts and the next touch stops it without opening a note', async ({page}) => {
  await withBuild('', async url => {
    await page.goto(url)
    const canvas = page.locator('.tree > canvas')
    await expect(canvas).toHaveAttribute('data-azimuth','0')
    // Dispatch a fixed-speed gesture independently of the test GPU's frame rate.
    await canvas.evaluate(el => {
      const root = el.parentElement
      const start = performance.now()
      const fire = (type, x, ms) => {
        const e = new PointerEvent(type, { bubbles:true, pointerId:41, pointerType:'touch', clientX:x, clientY:90 })
        Object.defineProperty(e, 'timeStamp', { value:start+ms })
        el.dispatchEvent(e)
      }
      el.setPointerCapture = () => {}
      fire('pointerdown', 80, 0)
      fire('pointermove', 120, 25)
      fire('pointermove', 160, 50)
      fire('pointerup', 160, 52)
      delete el.setPointerCapture
      if (!root.hasAttribute('data-spinning')) throw new Error('No momentum on release')
    })
    await expect(canvas).not.toHaveAttribute('data-azimuth','0')
    const after = await canvas.getAttribute('data-azimuth')
    await expect(canvas).not.toHaveAttribute('data-azimuth',after)
    await canvas.tap()
    await expect(page.locator('[data-spinning]')).toHaveCount(0)
    const stopped = await canvas.getAttribute('data-azimuth')
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
    await expect(canvas).toHaveAttribute('data-azimuth',stopped)
    await expect(page.locator('dialog[open]')).toHaveCount(0)
  })
})

for (const mode of ['classic', 'no-webgl', 'failed-3d']) {
  test('mobile invitation can send an encrypted custom bauble in mode '+mode, async ({page}) => {
    const {makeKeys, openNote} = await import('../src/vault.ts')
    const {decodeProtectedHeader} = await import('jose')
    const owner = await makeKeys()
    const code = 'ABCDEF123456'
    const scripts = []
    const errors = []
    const sent = []
    page.on('pageerror', e => errors.push(e.message))
    page.on('request', req => { if (req.resourceType()==='script') scripts.push(req.url()) })
    await page.setViewportSize({width:414,height:736})
    if (mode === 'classic') {
      await page.route('**/assets/index-*.js', route => route.abort())
      await page.addInitScript(() => {
        delete HTMLDialogElement.prototype.showModal
        delete HTMLDialogElement.prototype.close
        delete window.AbortController
        delete window.AbortSignal
        delete Crypto.prototype.randomUUID
        delete Element.prototype.replaceChildren
        delete Object.hasOwn
        Object.defineProperty(MediaQueryList.prototype,'addEventListener',{value:undefined})
      })
    } else if (mode === 'no-webgl') {
      await page.addInitScript(() => {
        delete window.WebGL2RenderingContext
        delete AbortSignal.timeout
      })
    } else {
      await page.route('**/assets/spatial-*.js', route => route.abort())
    }
    await withBuild('https://mytree.example.org', async home => {
      await page.route('https://mytree.example.org/ready', route => route.fulfill({ json:{ready:true} }))
      await page.route('https://mytree.example.org/rest/v1/rpc/mytree', route => {
        const {operation,payload}=route.request().postDataJSON()
        if (operation === 'send') sent.push(payload)
        return route.fulfill({json: operation==='view' ? {
          name:'Luz', design:1, zone:'UTC', opensAt:'2026-12-25T00:00:00Z', open:false, publicKey:owner.publicKey,
          items:[{id:'00000000-0000-4000-8000-000000000001',color:'ruby',ornament:2}],
        } : {ok:true}})
      })
      await page.goto(home+'#a/'+code)
      await expect(page.locator('.tree > svg')).toBeVisible()
      await expect(page.locator('.tree .ornament')).toBeVisible()
      await expect(page.locator('#send')).toBeInViewport()
      await expect(page.getByText('Crear mi árbol',{exact:true})).toBeInViewport()
      await page.locator('#send').tap()
      await page.getByLabel('Azul',{exact:true}).check()
      await page.getByLabel('Gota',{exact:true}).check()
      await page.getByLabel('Ondas',{exact:true}).check()
      await page.getByLabel('Mate',{exact:true}).check()
      await expect(page.locator('#sample svg')).toBeVisible()
      await page.locator('#compose').tap()
      const note = { author:'Álex', message:'¡Felices fiestas! 🎁' }
      await page.getByLabel('Tu nombre').fill(note.author)
      await page.getByLabel('Tu mensaje',{exact:true}).fill(note.message)
      await page.getByRole('button',{name:'Colgar en el árbol'}).tap()
      await expect(page.getByText('¡Mensaje colgado!')).toBeVisible()
      expect(sent).toHaveLength(1)
      expect(sent[0].color).toBe('ice')
      expect(decodeProtectedHeader(sent[0].envelope).ornament).toBe(26)
      expect(await openNote(owner.publicKey,owner.d,code,'ice',sent[0].envelope)).toEqual(note)
      expect(scripts.some(s=>s.includes('/classic-'))).toBe(mode==='classic')
      if (mode!=='failed-3d') expect(scripts.some(s=>/\/(three-|spatial-)/.test(s))).toBe(false)
      expect(errors).toEqual([])
      await page.locator('#done').tap()
      await page.locator('.actions a').tap()
      await expect(page.locator('#create')).toBeVisible()
    })
  })
}
