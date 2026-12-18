import '@fontsource-variable/fraunces'
import '@fontsource-variable/fraunces/wght-italic.css'
import '@fontsource-variable/nunito-sans'
import './style.css'
import { api, demo, local, type Access, type Tree } from './api'
import { examples, landscape, pageSize, tree } from './art'
import { reveal, setupLights } from './reveal'

const $ = <T extends HTMLElement = HTMLElement>(selector: string) => document.querySelector<T>(selector)!
const dialog = $('dialog') as HTMLDialogElement
const content = $('#content')
const intro = $('.intro')
const scene = $('.scene')
const actions = $('.actions')
let revision = 0
let page = 0
let activeModal = new AbortController()

const icons = {
  arrow: 'M4 12h16m-7-7 7 7-7 7',
  code: 'M10 4 6 20M18 4l-4 16M4 9h17M3 15h17',
  mail: 'M3 5h18v14H3zM3 6l9 7 9-7',
  share: 'M12 15V3m-5 5 5-5 5 5M5 11H3v10h18V11h-2',
  refresh: 'M20 5v6h-6m6 0a8 8 0 1 0-1 6',
}
const icon = (name: keyof typeof icons) =>
  `<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${icons[name]}"/></svg>`
const nameField = '<label>Tu nombre<input name="person" required maxlength="32" autocomplete="given-name" placeholder="Ej. Nora"></label>'
const link = (fragment: string) => new URL(`#${fragment}`, location.href).href
const errorText = (error: unknown) => error instanceof Error ? error.message : 'Inténtalo de nuevo.'

$('#landscape').innerHTML = landscape()
setupLights($<HTMLButtonElement>('#lights'))
$('.close').onclick = () => dialog.close()
dialog.onclick = e => { if (e.target === dialog) dialog.close() }
dialog.addEventListener('close', () => {
  if (!dialog.open) {
    activeModal.abort()
    content.replaceChildren()
  }
})
$('#help').onclick = () => modal('Cómo funciona', `
  <ol>
    <li>Crea un árbol con tu nombre y guarda tu enlace privado.</li>
    <li>Comparte solo la invitación. Cada persona podrá colgar una bola con un mensaje.</li>
    <li>El 25 de diciembre, abre tu enlace privado. Agita el móvil y gíralo para leer cada nota, o usa los botones.</li>
  </ol>${local ? '<p>Modo local: los árboles duran hasta que se reinicie el servidor.</p>' : ''}
  ${demo ? '<p>En esta demostración solo puedes abrir notas de ejemplo. Para crear y compartir árboles hace falta conectar la base de datos.</p>' : ''}`)

function modal(title: string, html: string) {
  activeModal.abort()
  activeModal = new AbortController()
  $('[role=alert]').textContent = ''
  content.innerHTML = `<h2 id="modal-title"></h2>${html}`
  $('#modal-title').textContent = title
  if (!dialog.open) dialog.showModal()
  content.querySelector<HTMLElement>('input:not([readonly]), textarea, button')?.focus()
  return activeModal.signal
}

function form(title: string, html: string, submit: string, run: (data: FormData) => Promise<() => void>) {
  const signal = modal(title, `<form>${html}<button class="primary">${submit}</button></form>`)
  const form = $<HTMLFormElement>('form')
  form.onsubmit = async e => {
    e.preventDefault()
    const current = revision
    const hash = location.hash
    const active = () => !signal.aborted && dialog.open && current === revision && hash === location.hash
    const button = form.querySelector('button')!
    if (button.disabled) return
    button.disabled = true
    $('[role=alert]').textContent = ''
    try {
      const onSuccess = await run(new FormData(form))
      if (active()) onSuccess()
    } catch (error) {
      if (active()) $('[role=alert]').textContent = errorText(error)
    } finally {
      button.disabled = false
    }
  }
}

function previewTree() {
  const wishes = [
    'Que este año nos sobren las sobremesas y nos falten las prisas.',
    'Ojalá siempre haya sitio para una silla más en nuestra mesa.',
    'Por otro año de canciones en el coche y de perdernos juntos.',
    'Te guardo el último trozo de turrón. ¡Feliz Navidad!',
  ]
  $('.intro p').textContent = 'Toca una bola para leer un deseo de ejemplo. En esta demo aún no se pueden compartir árboles.'
  const balls = scene.querySelectorAll<HTMLButtonElement>('button.ornament')
  balls.forEach((ball, i) => {
    ball.onclick = () => reveal(examples[i], modal, async () => {
      modal('Un deseo de ejemplo', '<p class="letter"></p><button class="secondary" id="return">Volver al árbol</button>')
      $('.letter').textContent = wishes[i % wishes.length]
      $('#return').onclick = () => dialog.close()
    })
  })
  actions.innerHTML = `<button class="primary" id="try">${icon('mail')} Abrir una bola</button>`
  $('#try').onclick = () => balls[Math.floor(Math.random() * balls.length)].click()
}

function home() {
  intro.innerHTML = `<h1>Un árbol,<br><em>mil deseos.</em></h1>
    <p>Invita a tus personas favoritas a colgar mensajes que abrirás en Navidad.</p>`
  scene.innerHTML = tree(examples, demo)
  if (demo) return previewTree()
  actions.innerHTML = `<button class="primary" id="create">Crear mi árbol ${icon('arrow')}</button>
    <button class="glass" id="join">${icon('code')} Tengo un código</button>`
  $('#create').onclick = () => form('Crea tu árbol', `${nameField}
    <p>Los mensajes se abrirán el 25 de diciembre a las 00:00 (${Intl.DateTimeFormat().resolvedOptions().timeZone}).</p>`,
  'Crear árbol', async data => {
    const access = await api.create(String(data.get('person')))
    return () => {
      history.pushState(null, '', link(`mi/${access.code}/${access.key}`))
      page = 0
      void render()
      links(access)
    }
  })
  $('#join').onclick = () => form('Visita un árbol',
    `<label>Código del árbol<input required name="code" maxlength="12" pattern="[a-fA-F0-9]{12}" placeholder="12 caracteres" autocapitalize="characters"></label>`,
    'Ver árbol', async data => () => { location.hash = `a/${String(data.get('code')).toUpperCase()}` })
}

function links(access: Access) {
  modal('Mis enlaces', `
    <p>Comparte este código: <strong>${access.code}</strong></p>
    <label>Enlace para invitados<input id="invite" readonly></label>
    <button id="copy-invite" class="primary">Copiar invitación</button>
    <hr>
    <label>Enlace privado<input id="private" readonly></label>
    <p>Guárdalo solo para ti. Es la única llave para leer mensajes y eliminar tu árbol.</p>
    <button id="copy-private" class="secondary">Copiar enlace privado</button>
    <button id="delete" class="danger">Eliminar árbol</button>`)
  for (const [id, fragment] of [['invite', `a/${access.code}`], ['private', `mi/${access.code}/${access.key}`]]) {
    const input = $<HTMLInputElement>(`#${id}`)
    input.value = link(fragment)
    input.onclick = () => input.select()
    const copy = $(`#copy-${id}`)
    copy.onclick = async () => {
      try {
        await navigator.clipboard.writeText(input.value)
        copy.textContent = '¡Copiado!'
      } catch {
        input.select()
        copy.textContent = 'Copia el enlace seleccionado'
      }
    }
  }
  $('#delete').onclick = () => form('¿Eliminar árbol?', '<p>Se perderán todos los mensajes y ambos enlaces dejarán de funcionar. No podrás recuperarlos.</p>', 'Sí, eliminar',
    async () => {
      await api.delete(access)
      return () => location.replace(link(''))
    })
}

function write(code: string) {
  const shades = { ruby: 'Rojo', gold: 'Dorado', ice: 'Azul', rose: 'Rosa' }
  form('Deja un mensaje', `${nameField}
    <label>Tu mensaje<textarea name="message" rows="4" required maxlength="600" placeholder="Esta Navidad te deseo…"></textarea></label>
    <fieldset><legend>Elige tu bola</legend>${Object.entries(shades).map(([color,label]) =>
      `<label class="shade ${color}"><input type="radio" name="color" aria-label="${label}" value="${color}" ${color === 'ruby' ? 'checked' : ''}><span></span></label>`).join('')}</fieldset>`,
  'Colgar en el árbol', async data => {
    await api.send(code, { author: String(data.get('person')), message: String(data.get('message')) }, String(data.get('color')))
    return () => {
      page = Infinity
      void render()
      modal('¡Mensaje colgado!', '<p>Solo quien tenga el enlace privado podrá leerlo a partir de Navidad.</p><button class="primary" id="done">Ver árbol</button>')
      $('#done').onclick = () => dialog.close()
    }
  })
}

function showTree(access: Access, data: Tree) {
  const count = data.items.length
  const owner = Boolean(access.key)
  // Christmas midnight always falls in the same year in UTC, even on older time zone databases.
  const year = new Date(data.opensAt).getUTCFullYear()
  const date = `25 de diciembre de ${year} · 00:00 (${data.zone})`
  intro.innerHTML = `<div class="count"></div><h1>Árbol de<br><em></em></h1><p></p>`
  $('.count').textContent = `${count} ${count === 1 ? 'mensaje' : 'mensajes'}`
  $('h1 em').textContent = data.name
  $('.intro p').textContent = !data.open ? `Se abre el ${date}` : owner
    ? count ? 'Elige una bola para abrir tu mensaje.' : 'Comparte la invitación para recibir mensajes.'
    : 'Deja un deseo en una bola. Solo lo podrá leer quien creó el árbol.'

  const last = Math.max(0, Math.ceil(count / pageSize) - 1)
  page = Math.min(page, last)
  const items = data.items.slice(page*pageSize, (page+1)*pageSize)
  scene.innerHTML = tree(items, owner)
  scene.querySelectorAll<HTMLButtonElement>('button.ornament').forEach((ball, i) => {
    ball.onclick = () => {
      if (!data.open) {
        modal('Una sorpresa de Navidad', `<p>Se abre el ${date}.</p>`)
        return
      }
      const item = items[i]
      reveal(item, modal, async signal => {
        const note = await api.read(access, item.id)
        if (signal.aborted || !dialog.open) return
        modal(`De ${note.author}`, `<p class="letter"></p>
          <button class="secondary" id="return">Volver al árbol</button>
          <button class="danger" id="remove">Eliminar mensaje</button>`)
        $('.letter').textContent = note.message
        $('#return').onclick = () => dialog.close()
        $('#remove').onclick = () => form('¿Eliminar mensaje?', '<p>Se quitará esta bola del árbol. No podrás recuperar su mensaje.</p>', 'Sí, eliminar',
          async () => {
            await api.remove(access, item.id)
            return () => {
              dialog.close()
              void render()
            }
          })
      })
    }
  })
  actions.innerHTML = (last ? `<nav><button aria-label="Anterior" ${!page ? 'disabled' : ''}>‹</button>${page+1} / ${last+1}<button aria-label="Siguiente" ${page === last ? 'disabled' : ''}>›</button></nav>` : '') +
    (owner ? `<button id="links" class="primary">${icon('share')} Mis enlaces</button>
    <button id="update" class="glass">${icon('refresh')} Actualizar</button>` :
    `<button id="send" class="primary">${icon('mail')} Dejar un mensaje</button>`)
  if (last) {
    $('nav button').onclick = () => { page--; showTree(access, data) }
    $('nav button:last-child').onclick = () => { page++; showTree(access, data) }
  }
  if (owner) {
    $('#links').onclick = () => links(access)
    $('#update').onclick = () => void render()
  } else $('#send').onclick = () => write(access.code)
}

async function render() {
  const current = ++revision
  const path = location.hash.slice(1)
  if (!path) return home()
  const match = /^(?:a\/([0-9A-F]{12})|mi\/([0-9A-F]{12})\/([a-f0-9-]{36}))$/.exec(path)
  actions.replaceChildren()
  intro.innerHTML = '<p role="status">Buscando tu árbol…</p>'
  scene.innerHTML = tree([], false)
  try {
    if (!match) throw new Error('Enlace no válido')
    if (demo) throw new Error('Los árboles compartidos aún no están disponibles en esta demo.')
    const access = match[1] ? { code: match[1] } : { code: match[2], key: match[3] }
    const data = await api.view(access)
    if (current === revision) showTree(access, data)
  } catch (error) {
    if (current !== revision) return
    intro.innerHTML = '<h1 class="error"></h1>'
    $('h1').textContent = errorText(error)
    actions.innerHTML = '<button class="primary">Reintentar</button><a class="glass" href="#">Inicio</a>'
    $('.actions button').onclick = () => void render()
  }
}

window.addEventListener('hashchange', () => {
  dialog.close()
  page = 0
  void render()
})
void render()
