import { listen, watchMedia } from './compat'
import { ornamentArt } from './ornaments'
import type { Ornament } from './api'

type Modal = (title: string, html: string) => AbortSignal
type Read = (signal: AbortSignal) => Promise<void>

function pulse(ms: number) {
  try { navigator.vibrate?.(ms) }
  catch { /* The visual meter also works without haptics. */ }
}

function sample(a: DeviceMotionEventAcceleration | null) {
  if (a?.x == null || a.y == null || a.z == null) return
  const xyz = [a.x, a.y, a.z]
  if (xyz.every(Number.isFinite)) return xyz
}

function foldedNote(modal: Modal, read: Read, useGravity: boolean) {
  const signal = modal('Una nota para ti', `
    <div class="unwrap">
      <div class="step">2 de 2 · Giro</div>
      <div class="folded" aria-hidden="true"><span>✦</span></div>
      <p>Gira el móvil en horizontal para leer tu mensaje.</p>
      <button class="primary" id="unfold">Desplegar papel</button>
    </div>`)
  const button = document.querySelector<HTMLButtonElement>('#unfold')!
  const unfold = async () => {
    if (button.disabled || signal.aborted || document.hidden) return
    button.disabled = true
    try {
      await read(signal)
    } catch {
      if (!signal.aborted) {
        document.querySelector('[role=alert]')!.textContent = 'No se pudo leer la nota. Vuelve a intentarlo.'
        button.disabled = false
      }
    }
  }
  button.onclick = unfold
  const landscape = matchMedia('(orientation: landscape)')
  if (landscape.matches) {
    document.querySelector('.unwrap p')!.textContent = 'Ya estás en horizontal. Pulsa el botón para leer tu nota.'
  }
  watchMedia(landscape, () => {
    if (landscape.matches) void unfold()
  }, signal)

  // If portrait lock keeps the viewport upright, detect a steady sideways hold.
  if (!useGravity || landscape.matches) return
  let since: number | undefined
  let lastTime = -Infinity
  let side = 0
  listen(window, 'devicemotion', e => {
    const event = e as DeviceMotionEvent
    const xyz = sample(event.accelerationIncludingGravity)
    if (!xyz || document.hidden || Math.abs(xyz[0]) < 7.5 ||
        Math.abs(xyz[1]) > 4 || Math.abs(Math.hypot(...xyz)-9.81) > 1.5) {
      since = undefined
      return
    }
    const now = event.timeStamp
    const direction = Math.sign(xyz[0])
    if (since === undefined || side !== direction || now-lastTime > 200) since = now
    lastTime = now
    side = direction
    if (now-since >= 300) void unfold()
  }, signal)
}

export function reveal(item: Ornament, modal: Modal, read: Read) {
  const signal = modal('Agita el móvil', `
    <div class="unwrap">
      <div class="step">1 de 2 · Movimiento</div>
      <div class="orbit ${item.color}" aria-hidden="true">${item.ornament == null ? '<span class="bauble"></span>' : ornamentArt(item.color,item.ornament,'reveal')}</div>
      <div class="meter">
        <progress max="100" value="0" aria-label="Apertura"></progress>
        <span id="percent" aria-hidden="true">0 %</span>
      </div>
      <p id="motion" role="status">Agita suavemente hasta que salga el papel.</p>
      <button class="secondary" id="skip">Abrir sin agitar</button>
    </div>`)
  const motion = document.querySelector('#motion')!
  const progress = document.querySelector('progress')!
  const percent = document.querySelector('#percent')!
  const orbit = document.querySelector<HTMLElement>('.orbit')!
  let hasGravity = false
  let hasReading = false
  let started = false
  function fold() {
    if (!signal.aborted) foldedNote(modal, read, hasGravity)
  }
  document.querySelector<HTMLButtonElement>('#skip')!.onclick = fold

  // Compare readings across a time window, not adjacent high-frequency samples.
  let previous: number[] | undefined
  let lastSample = -Infinity
  let lastPulse = -Infinity
  let direction = 1
  let settle: ReturnType<typeof setTimeout> | undefined
  signal.addEventListener('abort', () => clearTimeout(settle), { once: true })
  function shake(event: DeviceMotionEvent) {
    if (document.hidden) return
    const gravity = sample(event.accelerationIncludingGravity)
    const xyz = gravity ?? sample(event.acceleration)
    if (!xyz) return
    hasGravity = !!gravity
    if (!hasReading) motion.textContent = 'Agita suavemente hasta que salga el papel.'
    hasReading = true
    const now = event.timeStamp
    if (now-lastSample < 55) return
    const last = previous
    const elapsed = now-lastSample
    previous = xyz
    lastSample = now
    if (!last || elapsed > 400) return
    const delta = Math.hypot(xyz[0]-last[0], xyz[1]-last[1], xyz[2]-last[2])
    if (delta < 3.8) return
    const strength = Math.min(delta/24, 1)
    if (now-lastPulse < 135-45*strength) return
    lastPulse = now
    progress.value += 6 + strength*8
    percent.textContent = `${Math.floor(progress.value)} %`
    direction *= -1
    orbit.style.setProperty('--tilt', `${direction*(8+strength*17)}deg`)
    orbit.style.setProperty('--energy', String(progress.value/100))
    clearTimeout(settle)
    settle = setTimeout(() => orbit.style.removeProperty('--tilt'), 220)
    if (!started) {
      started = true
      motion.textContent = '¡Sigue así! La bola ya se mueve.'
    }
    // Longer and more frequent pulses as the shakes get faster and the meter fills.
    pulse(Math.round(9 + strength*23 + progress.value*.52))
    if (progress.value >= 100) fold()
  }

  async function requestMotion() {
    const Motion = window.DeviceMotionEvent as typeof DeviceMotionEvent & { requestPermission?: () => Promise<string> }
    if (!Motion) {
      motion.textContent = 'Movimiento no disponible. Usa el botón para soltar el papel.'
      return
    }
    try {
      if (Motion.requestPermission && await Motion.requestPermission() !== 'granted') {
        motion.textContent = 'Sin permiso de movimiento. Puedes abrir la bola con el botón.'
        return
      }
      if (signal.aborted) return
      listen(window, 'devicemotion', shake as EventListener, signal)
      const timeout = setTimeout(() => {
        if (!hasReading) motion.textContent = 'No llegan datos del sensor. Puedes usar el botón.'
      }, 2400)
      signal.addEventListener('abort', () => clearTimeout(timeout), { once: true })
    } catch {
      motion.textContent = 'No se pudo activar el movimiento. Usa el botón para continuar.'
    }
  }
  void requestMotion()
}

