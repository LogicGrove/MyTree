// Some WebKit releases support modules but predate native modal dialogs,
// AbortController, signal-bound events and modern MediaQueryList.
if (!Object.hasOwn) {
  Object.defineProperty(Object, 'hasOwn', {
    configurable: true, writable: true,
    value: (object: object, key: PropertyKey) => Object.prototype.hasOwnProperty.call(object, key),
  })
}

export function controller(): AbortController {
  if (typeof AbortController !== 'undefined') return new AbortController()
  const signal = Object.assign(document.createDocumentFragment(), {aborted: false})
  return {
    signal: signal as unknown as AbortSignal,
    abort() {
      if (signal.aborted) return
      signal.aborted = true
      signal.dispatchEvent(new Event('abort'))
    },
  }
}

export function listen(target: EventTarget, type: string, handler: EventListener, signal: AbortSignal, capture=false) {
  if (signal.aborted) return
  target.addEventListener(type, handler, capture)
  signal.addEventListener('abort', () => target.removeEventListener(type, handler, capture), {once:true})
}

export function watchMedia(query: MediaQueryList, change: () => void, signal?: AbortSignal) {
  if (query.addEventListener) {
    if (signal) listen(query, 'change', change, signal)
    else query.addEventListener('change', change)
  } else {
    query.addListener(change)
    signal?.addEventListener('abort', () => query.removeListener(change), {once:true})
  }
}

export function ensureDialog(dialog: HTMLDialogElement) {
  if (typeof dialog.showModal === 'function') return
  let previous: HTMLElement | null
  dialog.classList.add('compat-dialog')
  dialog.setAttribute('role','dialog')
  dialog.setAttribute('aria-modal','true')
  dialog.open = false
  dialog.showModal = () => {
    previous = document.activeElement as HTMLElement
    dialog.open = true
    dialog.setAttribute('open','')
    document.body.classList.add('modal-open')
  }
  dialog.close = () => {
    if (!dialog.open) return
    dialog.open = false
    dialog.removeAttribute('open')
    document.body.classList.remove('modal-open')
    dialog.dispatchEvent(new Event('close'))
    previous?.focus()
  }
  document.addEventListener('keydown', e => {
    if (!dialog.open) return
    if (e.key === 'Escape') dialog.close()
    if (e.key !== 'Tab') return
    const controls = dialog.querySelectorAll<HTMLElement>('button:enabled,input:enabled,textarea:enabled,a[href]')
    const first = controls[0], last = controls[controls.length - 1]
    if (document.activeElement === (e.shiftKey ? first : last)) {
      e.preventDefault()
      ;(e.shiftKey ? last : first).focus()
    }
  })
}

// Older WebViews interpret a present-but-undefined JWK "ext" as false.
// Omit only that absent optional field on ephemeral EC public keys. Forward
// the native extractability and usages unchanged, including on private keys.
function supportLegacyJwk() {
  const subtle = window.crypto?.subtle
  if (!subtle || typeof crypto.randomUUID === 'function') return
  const native = subtle.importKey.bind(subtle)
  const importKey = (format: KeyFormat, data: JsonWebKey | BufferSource, algorithm: AlgorithmIdentifier,
    extractable: boolean, usages: KeyUsage[]) => {
    if (format === 'jwk') {
      let key = data as JsonWebKey
      if (typeof algorithm !== 'string' && algorithm.name === 'ECDH' && key?.kty === 'EC' &&
          !('d' in key) && extractable && 'ext' in key && key.ext === undefined) {
        key = { ...key }
        delete key.ext
      }
      return native(format, key, algorithm, extractable, usages)
    }
    return native(format, data as BufferSource, algorithm, extractable, usages)
  }
  subtle.importKey = importKey as SubtleCrypto['importKey']
}
try { supportLegacyJwk() } catch { /* A read-only native API remains usable. */ }
