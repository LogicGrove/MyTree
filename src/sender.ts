import { controller, listen } from './compat'
import { api, type Access, type Ornament, type Tree } from './api'
import { openSender } from './vault'
import { trial } from './trial'

let dismiss: (() => void) | undefined
export function hideSender() { dismiss?.() }

async function label(access: Access, data: Tree, item: Ornament) {
  if (access.code === 'prueba') return trial.read(item.id).author
  if (!access.key || !access.d || !data.publicKey) return
  if (item.sender) return openSender(data.publicKey, access.d, access.code, item.color, item.sender)
  // Older envelopes have only a single encrypted note. SQL must release it first.
  if (data.open) return (await api.read(access, item, data.publicKey))?.author
}

export function bindSender(ball: HTMLButtonElement, access: Access, data: Tree, item: Ornament) {
  let cached: Promise<string> | undefined
  function text() {
    return cached ??= label(access, data, item).then(name => {
      if (name) return 'De ' + name
      return data.open ? 'Nombre no disponible' : 'Descubrirás el nombre en Navidad'
    }).catch(() => {
      cached = undefined
      return 'Nombre no disponible'
    })
  }

  function show() {
    hideSender()
    if (ball.closest('[data-spinning]') || document.querySelector('dialog[open]')) return
    const tip = document.createElement('div')
    tip.id = 'sender-tip'
    tip.setAttribute('role','tooltip')
    const cleanup = controller()
    const { signal } = cleanup
    dismiss = () => {
      cleanup.abort()
      tip.remove()
      ball.removeAttribute('aria-describedby')
      dismiss = undefined
    }
    for (const type of ['pointerleave', 'blur']) listen(ball, type, hideSender, signal)
    for (const type of ['pointerdown', 'scroll', 'resize', 'wheel', 'blur']) {
      listen(window, type, hideSender, signal, true)
    }
    listen(window, 'keydown', e => { if ((e as KeyboardEvent).key === 'Escape') hideSender() }, signal)
    void text().then(value => {
      if (signal.aborted || !ball.isConnected || ball.hidden) return
      tip.textContent = value
      document.body.append(tip)
      ball.setAttribute('aria-describedby', tip.id)
      const box = ball.getBoundingClientRect()
      const left = box.left + (box.width - tip.offsetWidth) / 2
      tip.style.left = Math.max(8, Math.min(left, innerWidth - tip.offsetWidth - 8)) + 'px'
      const top = box.top - tip.offsetHeight - 6
      tip.style.top = (top < 8 ? box.bottom + 6 : top) + 'px'
    })
  }
  ball.onpointerenter = e => { if (e.pointerType !== 'touch' && !e.buttons) show() }
  ball.onfocus = () => { if (!CSS.supports('selector(:focus-visible)') || ball.matches(':focus-visible')) show() }

  return function showInDialog() {
    const row = document.createElement('p')
    row.className = 'sender-name'
    row.setAttribute('aria-live', 'polite')
    document.querySelector('#modal-title')!.after(row)
    void text().then(value => { if (row.isConnected) row.textContent = value })
  }
}
