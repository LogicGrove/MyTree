import type { Ornament } from './api'

type LightSensor = EventTarget & { start(): void; stop(): void; illuminance: number | null }

export function setupLights(button: HTMLButtonElement) {
  const set = (on: boolean) => {
    document.body.classList.toggle('night', on)
    button.setAttribute('aria-pressed', String(on))
  }
  const automatic = new AbortController()
  button.onclick = () => {
    automatic.abort()
    set(!document.body.classList.contains('night'))
  }
  const Sensor = (window as Window & { AmbientLightSensor?: new () => LightSensor }).AmbientLightSensor
  if (!Sensor) return
  try {
    const sensor = new Sensor()
    automatic.signal.addEventListener('abort', () => sensor.stop())
    sensor.addEventListener('reading', () => {
      if (sensor.illuminance == null) return
      if (sensor.illuminance < 25) set(true)
      if (sensor.illuminance > 45) set(false)
    }, { signal: automatic.signal })
    sensor.start()
  } catch {
    // Permission policy can block the sensor. The switch is always available.
  }
}

type Modal = (title: string, html: string) => AbortSignal

export function reveal(item: Ornament, modal: Modal, read: (signal: AbortSignal) => Promise<void>) {
  const signal = modal('Agita el móvil', `
    <span class="bauble ${item.color}" aria-hidden="true"></span>
    <progress max="100" value="0" aria-label="Apertura"></progress>
    <p id="motion">Agita hasta que salga el papel o usa el botón.</p>
    <button class="primary" id="skip">Abrir sin agitar</button>`)
  const motion = document.querySelector('#motion')!
  const progress = document.querySelector('progress')!
  document.querySelector<HTMLButtonElement>('#skip')!.onclick = fold

  function fold() {
    if (signal.aborted) return
    const folded = modal('Una nota para ti', `
      <div class="folded" aria-hidden="true">✦</div>
      <p>Gira el móvil en horizontal para leer tu mensaje.</p>
      <button class="primary" id="unfold">Desplegar papel</button>`)
    const button = document.querySelector<HTMLButtonElement>('#unfold')!
    const unfold = async () => {
      if (button.disabled || folded.aborted) return
      button.disabled = true
      try {
        await read(folded)
      } catch {
        if (!folded.aborted) {
          document.querySelector('[role=alert]')!.textContent = 'No se pudo leer la nota. Vuelve a intentarlo.'
          button.disabled = false
        }
      }
    }
    button.onclick = unfold
    const landscape = matchMedia('(orientation: landscape)')
    landscape.addEventListener('change', () => {
      if (landscape.matches) void unfold()
    }, { signal: folded })
  }

  let last: number[] | undefined
  let lastPulse = -Infinity
  function shake(event: DeviceMotionEvent) {
    const a = event.accelerationIncludingGravity ?? event.acceleration
    if (a?.x == null || a.y == null || a.z == null) return
    const sample = [a.x, a.y, a.z]
    const delta = last ? Math.hypot(a.x-last[0], a.y-last[1], a.z-last[2]) : 0
    last = sample
    if (delta < 4 || event.timeStamp - lastPulse < 90) return
    lastPulse = event.timeStamp
    const strength = Math.min(delta / 24, 1)
    progress.value += 5 + strength * 8
    navigator.vibrate?.(Math.round(8 + strength * 24 + progress.value * .52))
    if (progress.value >= 100) fold()
  }

  async function listen() {
    const Motion = window.DeviceMotionEvent as typeof DeviceMotionEvent & { requestPermission?: () => Promise<string> }
    try {
      if (Motion && (!Motion.requestPermission || await Motion.requestPermission() === 'granted')) {
        window.addEventListener('devicemotion', shake, { signal })
        return
      }
    } catch { /* use touch instead */ }
    motion.textContent = 'Movimiento no disponible. Usa el botón para abrir la bola.'
  }
  void listen()
}
