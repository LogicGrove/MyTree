type LightSensor = EventTarget & { start(): void; stop(): void; illuminance: number | null }

export function setupLights(button: HTMLButtonElement) {
  const Sensor = (window as Window & { AmbientLightSensor?: new () => LightSensor }).AmbientLightSensor
  let sensor: LightSensor | undefined
  let automatic = true
  let lux: number | null = null

  function set(on: boolean) {
    document.body.classList.toggle('night', on)
    button.setAttribute('aria-pressed', String(on))
  }

  function status() {
    const on = document.body.classList.contains('night')
    const state = on ? 'encendidas' : 'apagadas'
    const text = !automatic ? `Luces ${state} a mano.`
      : !sensor ? 'Sensor de luz no disponible. Usa la bombilla.'
      : lux == null ? 'Esperando la luz ambiental. También puedes usar la bombilla.'
      : `Luces automáticas ${state} · ${Math.round(lux)} lux`
    button.title = text
    const info = document.querySelector('#light-info')
    if (info) info.textContent = text
    const reset = document.querySelector<HTMLButtonElement>('#automatic')
    if (reset) {
      reset.hidden = !Sensor || !!sensor
      reset.onclick = start
    }
  }

  function stop() {
    const previous = sensor
    sensor = undefined
    lux = null
    previous?.stop()
  }

  function start() {
    if (!Sensor || sensor || document.hidden) return
    automatic = true
    try {
      const current = new Sensor()
      sensor = current
      current.addEventListener('reading', () => {
        if (sensor !== current || current.illuminance == null) return
        if (lux === current.illuminance) return
        lux = current.illuminance
        // Hysteresis prevents flicker near a single threshold.
        if (lux < 25) set(true)
        if (lux > 45) set(false)
        status()
      })
      current.addEventListener('error', () => {
        if (sensor !== current) return
        stop()
        status()
      })
      current.start()
    } catch { stop() }
    status()
  }

  button.onclick = () => {
    automatic = false
    stop()
    set(!document.body.classList.contains('night'))
    status()
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop()
    else if (automatic) start()
  })
  start()
  status()
  return status
}
