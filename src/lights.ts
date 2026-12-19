type LightSensor = EventTarget & { start(): void; stop(): void; illuminance: number | null }

export function setupLights(button: HTMLButtonElement) {
  const Sensor = (window as Window & { AmbientLightSensor?: new () => LightSensor }).AmbientLightSensor
  let sensor: LightSensor | undefined
  let automatic = true
  let lux: number | null = null
  let timer: ReturnType<typeof setTimeout> | undefined

  function festive() {
    const now = new Date()
    const opening = Date.parse(document.body.dataset.christmas || '')
    return (Number.isFinite(opening) && now.getTime() >= opening) || (now.getMonth() === 11 && now.getDate() === 25)
  }
  function set(on: boolean) {
    if (automatic && festive()) on = true
    document.body.classList.toggle('night', on)
    button.setAttribute('aria-pressed', String(on))
  }

  function status() {
    const on = document.body.classList.contains('night')
    const state = on ? 'encendidas' : 'apagadas'
    const text = !automatic ? `Luces ${state} a mano.`
      : lux == null ? 'Sin lectura de luz. Horario local de 19:00 a 08:00.'
      : `Luces automáticas ${state} · ${Math.round(lux)} lux`
    button.title = text
    const info = document.querySelector('#light-info')
    if (info) info.textContent = text
    const reset = document.querySelector<HTMLButtonElement>('#automatic')
    if (reset) {
      reset.hidden = automatic && (!Sensor || !!sensor)
      reset.textContent = Sensor ? 'Usar luz ambiental' : 'Usar horario automático'
      reset.onclick = start
    }
  }

  // This fallback is only for the scenery. Message release stays server-side.
  function schedule() {
    clearTimeout(timer)
    if (!automatic || document.hidden) return
    if (festive()) { set(true); status(); timer = setTimeout(schedule, 30000); return }
    if (lux !== null) { timer = setTimeout(schedule, 30000); return }
    const now = new Date()
    const hour = now.getHours()
    const night = hour < 8 || hour >= 19
    set(night)
    const next = new Date(now)
    if (hour >= 19) next.setDate(next.getDate() + 1)
    next.setHours(night ? 8 : 19, 0, 0, 0)
    timer = setTimeout(schedule, Math.min(30000,next.getTime() - now.getTime()))
    status()
  }

  function stop() {
    clearTimeout(timer)
    const previous = sensor
    sensor = undefined
    lux = null
    previous?.stop()
  }

  function start() {
    if (sensor || document.hidden) return
    automatic = true
    if (!Sensor) return schedule()
    try {
      const current = new Sensor()
      sensor = current
      current.addEventListener('reading', () => {
        if (sensor !== current) return
        const reading = current.illuminance
        if (reading === lux) return
        if (reading == null || !Number.isFinite(reading) || reading < 0) {
          if (lux !== null) {
            lux = null
            schedule()
          }
          return
        }
        lux = reading
        // Hysteresis prevents flicker near a single threshold.
        if (lux < 25) set(true)
        if (lux > 45) set(false)
        status()
      })
      current.addEventListener('error', () => {
        if (sensor !== current) return
        stop()
        schedule()
      })
      current.start()
    } catch { stop() }
    // Some browsers expose the constructor but never report any readings.
    schedule()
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
  window.addEventListener('mytree-christmas', () => { if (automatic) schedule() })
  start()
  status()
  return status
}

