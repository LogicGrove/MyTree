import '@fontsource-variable/fraunces'
import '@fontsource-variable/fraunces/wght-italic.css'
import '@fontsource-variable/nunito-sans'
import './style.css'
import { controller, ensureDialog, listen } from './compat'
import { api, ready, configured, local, type Ornament, type Access, type Tree } from './api'
import { ornamentArt } from './ornaments'
import { topperIcon, pageSize } from './art'
import { showTreeModel, previewBauble, leaveViewer } from './viewer'
import { validSecrets } from './vault'
import { saved, trial } from './trial'
import { setupGlass } from './glass'
import { bindSender, hideSender } from './sender'
import { reveal } from './reveal'
import { setupLights } from './lights'
import { storyFile, downloadStory } from './share'

const $ = <T extends HTMLElement = HTMLElement>(selector: string) => document.querySelector<T>(selector)!
const dialog = $('dialog') as HTMLDialogElement
ensureDialog(dialog)
const content = $('#content')
const intro = $('.intro')
const scene = $('.scene')
const actions = $('.actions')
let sharing = local
let revision = 0
let page = 0
let activeModal = controller()

const icons = {
  arrow: 'M4 12h16m-7-7 7 7-7 7',
  mail: 'M3 5h18v14H3zM3 6l9 7 9-7',
  share: 'M12 15V3m-5 5 5-5 5 5M5 11H3v10h18V11h-2',
  refresh: 'M20 5v6h-6m6 0a8 8 0 1 0-1 6',
}
const icon = (name: keyof typeof icons) =>
  `<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${icons[name]}"/></svg>`
const nameField = '<label>Tu nombre<input name="person" required maxlength="32" autocomplete="given-name" placeholder="Ej. Nora"></label>'
const link = (fragment: string) => {
  const url = new URL(location.href)
  url.search = ''
  url.hash = fragment
  return url.href
}
const errorText = (error: unknown) => error instanceof Error ? error.message : 'Inténtalo de nuevo.'

try { setupGlass() } catch { /* Optional backdrop effect. */ }
const updateLights = setupLights($<HTMLButtonElement>('#lights'))
$('.close').onclick = () => dialog.close()
dialog.onclick = e => { if (e.target === dialog) dialog.close() }
dialog.addEventListener('close', () => {
  if (!dialog.open) {
    activeModal.abort()
    content.textContent = ''
  }
})
$('#help').onclick = () => {
  modal('Cómo funciona', `
    <ol>
      ${scene.querySelector('.spatial') ? '<li>Arrastra para girar el árbol. Si lo sueltas rápido, seguirá girando hasta que se frene o lo toques. Separa dos dedos para ampliar. El botón con una bola te lleva a la siguiente. Pulsa 360° para centrar el árbol o × para volver.</li>' : '<li>Estás en la vista ilustrada. Para girar el árbol necesitas un navegador con WebGL 2.</li>'}
      <li>En tu árbol, pasa el ratón sobre una bola o tócala para ver quién la envió. Para abrirla, acepta el permiso de movimiento si te lo pide. Agita suavemente hasta que salga el papel. Si tu móvil vibra, notarás pulsos cada vez más largos.</li>
      <li>Gíralo en horizontal para leer. También puedes pulsar <strong>Abrir sin agitar</strong> y <strong>Desplegar papel</strong>.</li>${sharing ? '<li>Para recibir mensajes, crea un árbol compartido. Guarda el enlace privado y envía solo la invitación. Las notas se abren el 25 de diciembre y el árbol enciende sus luces automáticamente.</li>' : ''}
    </ol>
    <div class="light-help">
      <strong>Luces del árbol</strong>
      <p>Con poca luz se encienden solas. Sin lecturas del sensor se usa el horario del móvil, de 19:00 a 08:00. La bombilla activa el modo manual.</p>
      <p id="light-info"></p>
      <button id="automatic" class="secondary" hidden>Usar luz ambiental</button>
    </div>
    ${local ? '<p>En desarrollo, los árboles compartidos duran hasta reiniciar el servidor.</p>' : ''}`)
  updateLights()
}

function modal(title: string, html: string) {
  hideSender()
  activeModal.abort()
  activeModal = controller()
  $('[role=alert]').textContent = ''
  content.innerHTML = `<h2 id="modal-title"></h2>${html}`
  dialog.classList.toggle('customizing', !!content.querySelector('#sample'))
  dialog.classList.toggle('unwrapping', !!content.querySelector('.unwrap'))
  $('#modal-title').textContent = title
  if (!dialog.open) dialog.showModal()
  dialog.scrollTop = 0
  content.querySelector<HTMLElement>('input:not([readonly]):not([type=radio]), textarea, input[type=radio]:checked, button')?.focus({preventScroll:true})
  return activeModal.signal
}

function form(title: string, html: string, submit: string, run: (data: FormData) => Promise<() => void>) {
  const signal = modal(title, `<form>${html}<button class="primary" type="submit">${submit}</button></form>`)
  const form = $<HTMLFormElement>('form')
  form.onsubmit = async e => {
    e.preventDefault()
    const current = revision
    const hash = location.hash
    const active = () => !signal.aborted && dialog.open && current === revision && hash === location.hash
    const button = form.querySelector<HTMLButtonElement>('button[type=submit]')!
    if (button.disabled) return
    button.disabled = true
    const edit = form.querySelector<HTMLButtonElement>('#edit-ball')
    if (edit) edit.disabled = true
    $('[role=alert]').textContent = ''
    try {
      const onSuccess = await run(new FormData(form))
      if (active()) onSuccess()
    } catch (error) {
      if (active()) $('[role=alert]').textContent = errorText(error)
    } finally {
      button.disabled = false
      if (edit) edit.disabled = false
    }
  }
}

let design = 0
let session: Access | undefined
const privatePath = ({code,key,d}: Access) => `mi/${code}/${key}.${d}`
function parseLink(path: string): Access | undefined {
  const match = /^(?:a\/([A-Fa-f0-9]{12})|mi\/([A-Fa-f0-9]{12})\/([a-f0-9-]{36})\.([\w-]{43}))$/.exec(path)
  if (match?.[1]) return { code: match[1].toUpperCase() }
  if (match && validSecrets(match[3], match[4])) return { code: match[2].toUpperCase(), key:match[3], d:match[4] }
}

function accountFields(create: boolean) {
  const required = create ? '' : 'required'
  return `<div class="account-fields">
    <label>Usuario<input name="username" ${required} minlength="3" maxlength="24" autocomplete="username" autocapitalize="off" spellcheck="false" placeholder="Ej. nora_24"></label>
    <label>Contraseña<input name="password" ${required} minlength="12" maxlength="128" type="password" autocomplete="${create ? 'new' : 'current'}-password" placeholder="Mínimo 12 caracteres"></label>
  </div>`
}

function enter(access: Access, account: boolean) {
  session = account ? access : undefined
  history.pushState(null, '', link(account ? 'cuenta' : privatePath(access)))
  page = 0
  dialog.close()
  void render()
}

function home() {
  delete document.body.dataset.christmas
  window.dispatchEvent(new Event('mytree-christmas'))
  const draft = saved()
  if (draft) design = draft.design
  const labels = [['Menta','Lila','Hielo','Rosa'], ['Estrella','Luna','Corazón'], ['Cálidas','Frías','Multicolor']]
  const values = [design % 4, Math.floor(design / 4) % 3, Math.floor(design / 12)]
  const controls = ['Color', 'Punta', 'Luces'].map((title, group) =>
    `<fieldset class="options group-${group}"><legend>${title}</legend><div>${
      labels[group].map((label, i) => `<label title="${label}">
        <input type="radio" name="part-${group}" value="${i}" aria-label="${label}" ${values[group] === i ? 'checked' : ''}>
        <span aria-hidden="true">${group === 1 ? topperIcon(i) : ''}</span>
      </label>`).join('')
    }</div></fieldset>`).join('')
  intro.innerHTML = `<h1>Diseña tu árbol</h1><p></p>
    <div class="controls">${controls}</div>`
  const paint = () => {
    showTreeModel(scene, [], false, design)
    $('.intro p').textContent = sharing ? 'Cada invitado puede dejarte una nota para Navidad.'
      : scene.querySelector('.spatial') ? 'Arrastra para girar y separa dos dedos para explorar a pantalla completa.'
      : 'Escribe una nota de prueba, agita el móvil y gíralo para leerla.'
  }
  paint()
  intro.onchange = () => {
    const parts = Array.from(intro.querySelectorAll<HTMLInputElement>('input:checked'), input => Number(input.value))
    design = parts[0] + parts[1]*4 + parts[2]*12
    paint()
  }
  homeActions()
}

function homeActions() {
  const draft = saved()
  actions.innerHTML = `${sharing ? `<button class="primary" id="create">Crear mi árbol ${icon('arrow')}</button>` : ''}
    <button class="${sharing ? 'secondary' : 'primary'}" id="trial">${sharing ? (draft ? 'Continuar prueba' : 'Probar sin cuenta') : (draft ? 'Continuar mi prueba' : 'Crear árbol de prueba') + ' ' + icon('arrow')}</button>
    ${sharing ? '<button id="login" class="secondary">Ya tengo cuenta</button>' : ''}`
  $('#trial').onclick = () => {
    if (draft) {
      try { trial.redesign(design) }
      catch (error) { modal(errorText(error), ''); return }
      location.hash = 'prueba'
      return
    }
    form('Tu árbol de prueba', `${nameField}<p>Se guarda en este navegador. Solo tú añades notas y puedes abrirlas al instante. Esta prueba no se comparte.</p>`,
      'Empezar prueba', async data => {
        trial.create(String(data.get('person')), design)
        return () => { location.hash = 'prueba' }
      })
  }
  if (!sharing) return
  $('#login').onclick = () => form('Entra en tu cuenta', accountFields(false) +
    '<p>Si guardaste tu enlace privado, también puedes pegarlo en «Tengo un código».</p>', 'Entrar', async data => {
      const access = await api.login(String(data.get('username')), String(data.get('password')))
      return () => enter(access, true)
    })
  $('#create').onclick = () => form('Crea tu árbol', `${nameField}
    <p>Para entrar desde otros dispositivos, elige un usuario y una contraseña. Si dejas ambos en blanco, necesitarás el enlace privado.</p>
    ${accountFields(true)}
    <p>Tu nombre será visible para tus invitados. Abrirás las notas a partir del 25 de diciembre a las 00:00 de tu zona horaria.</p>`,
  'Crear árbol', async data => {
    const username = String(data.get('username'))
    const person = String(data.get('person'))
    const chosenDesign = design
    const access = await api.create(person, chosenDesign, username, String(data.get('password')))
    return () => {
      enter(access, !!username)
      links(access, {name:person,design:chosenDesign,items:[]})
    }
  })
}

$('#join').hidden = !sharing
$('#join').onclick = () => form('Visita un árbol',
  `<label>Código del árbol o enlace<input required name="code" maxlength="400" placeholder="Código o enlace de MyTree" autocapitalize="off" spellcheck="false"></label>
  <p>Usa una invitación para dejar una nota. Con tu enlace privado puedes entrar en tu árbol desde cualquier dispositivo.</p>`,
  'Ver árbol', async data => {
    const value = String(data.get('code')).trim()
    if (/^[A-Fa-f0-9]{12}$/.test(value)) return () => { location.hash = `a/${value.toUpperCase()}` }
    let fragment = value.replace(/^#/, '')
    if (/^https?:/i.test(value)) {
      const pasted = new URL(value)
      const preview = /^\/a\/([A-Fa-f0-9]{12})$/.exec(pasted.pathname)
      if (pasted.origin === (import.meta.env.VITE_API_URL || location.origin) && preview && !pasted.hash) {
        return () => { location.hash = 'a/' + preview[1].toUpperCase() }
      }
      const canonical = (path: string) => path.replace(/index\.html$/, '')
      if (pasted.origin !== location.origin || canonical(pasted.pathname) !== canonical(location.pathname)) {
        throw new Error('Pega un enlace de esta página de MyTree.')
      }
      fragment = pasted.hash.slice(1)
    }
    const access = parseLink(fragment)
    if (!access) throw new Error('Comprueba el código o enlace.')
    return () => { location.hash = access.key ? privatePath(access) : `a/${access.code}` }
  })


function links(access: Access, data: Pick<Tree,'name'|'design'|'items'>) {
  modal('Mis enlaces', `
    <p>Código de invitación <strong>${access.code}</strong></p>
    <label>Enlace para invitados<input id="invite" readonly></label>
    <button id="copy-invite" class="primary">Copiar invitación</button>
    <button id="share-invite" class="secondary">Compartir enlace</button>
    <button id="whatsapp" class="secondary">Enviar enlace por WhatsApp</button>
    <button id="share-story" class="secondary" disabled>Preparando imagen…</button>
    <button id="download-story" class="secondary" disabled>Descargar historia</button>
    <p>Comparte la imagen en WhatsApp o Instagram. En Instagram añade el enlace con el sticker de enlace; en WhatsApp pega el enlace en otra historia o en el chat.</p>
    <hr>
    <label>Enlace privado<input id="private" readonly></label>
    <p>Guárdalo en un lugar seguro. Quien lo tenga puede leer tus notas desde Navidad y borrar el árbol. Si pierdes todos tus accesos, no podremos recuperarlos.</p>
    <button id="copy-private" class="secondary">Copiar enlace privado</button>
    <button id="logout" class="secondary">Salir</button>
    <button id="delete" class="danger">Eliminar árbol</button>`)
  $('#logout').onclick = () => {
    session = undefined
    location.replace(link(''))
  }
  for (const [id, fragment] of [['invite', `a/${access.code}`], ['private', privatePath(access)]]) {
    const input = $<HTMLInputElement>(`#${id}`)
    input.value = id === 'invite' ? (import.meta.env.VITE_API_URL || location.origin) + '/' + fragment : link(fragment)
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
  const share = $<HTMLButtonElement>('#share-invite')
  share.hidden = false
  share.onclick = async () => {
    try {
      if (!navigator.share) { $('#copy-invite').click(); return }
      await navigator.share({title:'MyTree',text:'¿Me dejas un mensaje para Navidad en el árbol de '+data.name+'?',url:$<HTMLInputElement>('#invite').value})
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'AbortError')) $('#copy-invite').click()
    }
  }
  $('#whatsapp').onclick = () => {
    const invite = $<HTMLInputElement>('#invite').value
    window.open('https://wa.me/?text='+encodeURIComponent('¿Me dejas un mensaje para Navidad? '+invite),'_blank','noopener,noreferrer')
  }
  const story = $<HTMLButtonElement>('#share-story')
  const download = $<HTMLButtonElement>('#download-story')
  void storyFile(data, access.code).then(file => {
    story.disabled = download.disabled = false
    story.textContent = 'Compartir historia personalizada'
    download.onclick = () => downloadStory(file)
    story.onclick = async () => {
      try {
        if (navigator.canShare?.({files:[file]}) && navigator.share) await navigator.share({files:[file]})
        else downloadStory(file)
      } catch (error) { if (!(error instanceof DOMException && error.name === 'AbortError')) downloadStory(file) }
    }
  }).catch(() => { story.textContent = 'No se pudo preparar la historia'; })
  $('#delete').onclick = () => form('¿Eliminar árbol?', '<p>Se perderán todos los mensajes y ambos enlaces dejarán de funcionar. No podrás recuperarlos.</p>', 'Sí, eliminar',
    async () => {
      await api.delete(access)
      return () => location.replace(link(''))
    })
}

const createLink = '<a class="secondary make-tree" href="#">Crear mi árbol</a>'
const shades = { ruby: 'Rojo', gold: 'Dorado', ice: 'Azul', rose: 'Rosa' }
const choices = [
  ['Forma', 'Redonda', 'Alargada', 'Gota'],
  ['Dibujo', 'Copos', 'Espiral', 'Ondas'],
  ['Reflejos', 'Brillante', 'Satinado', 'Mate'],
]

function write(code: string, author = '', publicKey?: string) {
  const testing = code === 'prueba'
  let message = ''
  let color: Ornament['color'] = 'ruby'
  let ornament = 0

  function customize() {
    const controls = choices.map(([label, ...options], group) =>
      `<fieldset class="segments"><legend>${label}</legend><div>${options.map((name,i) =>
        `<label><input type="radio" name="detail-${group}" value="${i}" ${Math.floor(ornament/(3**group))%3===i?'checked':''}><span>${name}</span></label>`
      ).join('')}</div></fieldset>`).join('')
    modal('Personaliza tu bola', `
      <div id="sample" aria-hidden="true"></div>
      <fieldset class="colors"><legend>Color</legend><div>${(Object.keys(shades) as Ornament['color'][]).map(value =>
        `<label class="shade ${value}"><input type="radio" name="color" aria-label="${shades[value]}" value="${value}" ${color===value?'checked':''}><span></span></label>`).join('')}</div></fieldset>
      ${controls}
      <button class="primary" id="compose">Escribir mensaje ${icon('arrow')}</button>`)
    const sample = $('#sample')
    const paint = () => {
      color = $<HTMLInputElement>('#content input[name=color]:checked').value as Ornament['color']
      ornament = choices.reduce((sum,_,i) =>
        sum + Number($<HTMLInputElement>(`input[name=detail-${i}]:checked`).value) * 3**i, 0)
      sample.innerHTML = ornamentArt(color,ornament,'sample')
    }
    listen(content,'change',paint,activeModal.signal)
    paint()
    $('#compose').onclick = compose
  }

  function compose() {
    form(testing ? 'Añade una nota' : 'Escribe tu mensaje', `
      <div class="chosen">${ornamentArt(color,ornament,'chosen')}<button type="button" class="secondary" id="edit-ball">Editar bola</button></div>
      ${nameField}
      ${testing ? '' : '<p class="sender-hint">Quien creó el árbol podrá ver tu nombre al recibir la bola. Tu mensaje seguirá cerrado hasta Navidad.</p>'}
      <label>Tu mensaje<textarea name="message" rows="4" required maxlength="600" placeholder="Esta Navidad te deseo…"></textarea></label>`,
    'Colgar en el árbol', async data => {
      const note = { author: String(data.get('person')), message: String(data.get('message')) }
      if (testing) trial.send(note, color, ornament)
      else await api.send(code, note, color, publicKey!, ornament)
      return () => {
        page = Infinity
        void render()
        if (testing) return dialog.close()
        modal('¡Mensaje colgado!', `<p>Tu nota está cifrada. Solo quien creó este árbol podrá abrirla a partir de Navidad.</p>
          <button class="primary" id="done">Ver árbol</button>${createLink}`)
        $('#done').onclick = () => dialog.close()
      }
    })
    const person = $<HTMLInputElement>('input[name=person]')
    const note = $<HTMLTextAreaElement>('textarea')
    person.value = author
    note.value = message
    $('#edit-ball').onclick = () => {
      author = person.value
      message = note.value
      customize()
    }
    if (!testing) content.insertAdjacentHTML('beforeend',createLink)
    if (author) note.focus()
    else person.focus()
  }
  customize()
}

function showTree(access: Access, data: Tree) {
  document.body.dataset.christmas = !access.key && access.code === 'prueba' ? '' : data.opensAt
  window.dispatchEvent(new Event('mytree-christmas'))
  const count = data.items.length
  const testing = access.code === 'prueba'
  const owner = testing || Boolean(access.key)
  document.body.classList.toggle('guest', !owner)
  // Christmas midnight always falls in the same year in UTC, even on older time zone databases.
  const year = new Date(data.opensAt).getUTCFullYear()
  const date = `25 de diciembre de ${year} · 00:00 (${data.zone})`
  intro.innerHTML = `<div class="count"></div><h1>Árbol de<br><em></em></h1><p></p>`
  $('.count').textContent = `${count} ${count === 1 ? 'mensaje' : 'mensajes'}`
  $('h1 em').textContent = data.name
  $('.intro p').textContent = testing
    ? 'Prueba en este navegador. ' + (count ? 'Toca una bola, agita el móvil y gíralo para leer.' : 'Añade una nota para colgar la primera bola.')
    : !data.open ? `Se abre el ${date}` : owner
    ? count ? 'Toca una bola, agita el móvil y gíralo para leer.' : 'Comparte la invitación para recibir mensajes.'
    : 'Deja un deseo en una bola. Solo lo podrá leer quien creó el árbol.'

  const last = Math.max(0, Math.ceil(count / pageSize) - 1)
  const focusNew = page === Infinity
  page = Math.min(page, last)
  const items = data.items.slice(page*pageSize, (page+1)*pageSize)
  hideSender()
  showTreeModel(scene, items, owner, data.design, focusNew, data.items)
  scene.querySelectorAll<HTMLButtonElement>('button.ornament').forEach((ball, i) => {
    const item = items[i]
    const showSender = bindSender(ball, access, data, item)
    ball.onclick = () => {
      if (!data.open) {
        modal('Una sorpresa de Navidad', '<p id="locked"></p>')
        showSender()
        $('#locked').textContent = `Se abre el ${date}.`
        return
      }
      const read = async (signal: AbortSignal) => {
        const note = testing ? trial.read(item.id) : await api.read(access, item, data.publicKey!)
        if (signal.aborted || !dialog.open) return
        modal(note ? `De ${note.author}` : 'No se pudo descifrar', `<p class="letter"></p>
          <button class="secondary" id="return">Volver al árbol</button>
          <button class="danger" id="remove">Eliminar mensaje</button>`)
        $('.letter').textContent = note?.message ?? 'Comprueba tu acceso antes de eliminar esta bola. La nota puede estar dañada.'
        $('#return').onclick = () => dialog.close()
        $('#remove').onclick = () => form('¿Eliminar mensaje?', '<p>Se quitará esta bola del árbol. No podrás recuperar su mensaje.</p>', 'Sí, eliminar',
          async () => {
            if (testing) trial.remove(item.id)
            else await api.remove(access, item.id)
            return () => {
              dialog.close()
              void render()
            }
          })
      }
      reveal(item, modal, read)
      showSender()
      previewBauble(i, activeModal.signal)
    }
  })
  actions.innerHTML = (last && owner ? `<nav><button aria-label="Anterior" ${!page ? 'disabled' : ''}>‹</button>${page+1} / ${last+1}<button aria-label="Siguiente" ${page === last ? 'disabled' : ''}>›</button></nav>` : '') +
    (testing ? `<button id="send" class="primary">${icon('mail')} Añadir nota</button>
    <a class="secondary" href="#">Editar diseño</a><button class="danger" id="delete">Borrar prueba</button>` :
    owner ? `<button id="links" class="primary">${icon('share')} Compartir mi árbol</button>
    <button id="update" class="glass">${icon('refresh')} Actualizar</button>` :
    `<button id="send" class="primary">${icon('mail')} Enviar mensaje</button>${createLink}`)
  if (last && !owner) {
    $('.count').insertAdjacentHTML('beforeend', `<select aria-label="Grupo de bolas">${Array.from({length:last+1}, (_,i) =>
      `<option value="${i}" ${page===i?'selected':''}>Bolas ${i*pageSize+1}–${Math.min(count,(i+1)*pageSize)}</option>`).join('')}</select>`)
    const select = $<HTMLSelectElement>('.count select')
    select.onchange = () => { page = Number(select.value); showTree(access,data) }
  }
  if (last && owner) {
    $('nav button').onclick = () => { page--; showTree(access, data) }
    $('nav button:last-child').onclick = () => { page++; showTree(access, data) }
  }
  if (testing) {
    $('#send').onclick = () => write(access.code, data.name)
    $('#delete').onclick = () => form('¿Borrar prueba?', '<p>Se borrarán el árbol de prueba y sus notas de este navegador.</p>', 'Sí, borrar',
      async () => {
        trial.delete()
        return () => { location.hash = '' }
      })
  } else if (owner) {
    $('#links').onclick = () => links(access, data)
    $('#update').onclick = () => void render()
  } else $('#send').onclick = () => write(access.code, undefined, data.publicKey)
}

async function render() {
  hideSender()
  const current = ++revision
  const path = location.hash.slice(1)
  document.body.classList.toggle('editing', !path)
  document.body.classList.toggle('guest', /^a\/[A-Fa-f0-9]{12}$/.test(path))
  if (path !== 'cuenta') session = undefined
  const signIn = path === 'cuenta' && !session
  if (!path || signIn) {
    if (signIn) history.replaceState(null, '', link(''))
    document.body.classList.add('editing')
    home()
    if (configured && !sharing && await ready() && current === revision) {
      sharing = true
      $('#join').hidden = false
      $('.intro p').textContent = 'Cada invitado puede dejarte una nota para Navidad.'
      homeActions()
    }
    if (signIn && current === revision && !dialog.open) $('#login')?.click()
    return
  }
  const access = path === 'cuenta' ? session : parseLink(path)
  actions.textContent = ''
  intro.innerHTML = '<p role="status">Buscando tu árbol…</p>'
  try {
    if (path === 'prueba') return showTree({ code: 'prueba' }, trial.view())
    if (!scene.hasChildNodes()) showTreeModel(scene, [], false)
    if (!access) throw new Error('Enlace no válido')
    if (!configured) throw new Error('Las invitaciones aún no están disponibles.')
    const data = await api.view(access)
    if (current === revision) {
      sharing = true
      $('#join').hidden = false
      showTree(access, data)
    }
  } catch (error) {
    if (current !== revision) return
    document.body.classList.remove('guest')
    showTreeModel(scene, [], false)
    intro.innerHTML = '<h1 class="error"></h1>'
    $('h1').textContent = errorText(error)
    actions.innerHTML = '<button class="primary">Reintentar</button><a class="glass" href="#">Inicio</a>'
    $('.actions button').onclick = () => void render()
  }
}

$('.brand').onclick = event => {
  if (location.hash.startsWith('#mi/') || location.hash === '#cuenta') {
    event.preventDefault()
    location.replace(link(''))
  }
}

window.addEventListener('hashchange', () => {
  dialog.close()
  leaveViewer()
  page = 0
  void render()
})
void render()
document.documentElement.setAttribute('data-mytree','ready')
