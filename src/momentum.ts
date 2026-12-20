// Angular velocity in radians/ms, integrated over real frame times so the
// stopping distance stays the same on a slow phone and a 120 Hz screen.
export class Momentum {
  private readonly reduced = matchMedia('(prefers-reduced-motion: reduce)')
  private speed = 0
  private last = 0
  private x = 0
  private spinning = false

  start(e: PointerEvent) {
    this.stop()
    this.last = e.timeStamp
    this.x = e.clientX
  }

  sample(e: PointerEvent, width: number) {
    if (!width || e.clientX === this.x) return
    const dt = Math.max(1, e.timeStamp - this.last)
    const delta = (this.x - e.clientX) * 2 * Math.PI / width
    const velocity = delta / Math.max(12, dt)
    const weight = 1 - Math.exp(-dt / 36)
    this.speed = this.speed * velocity <= 0 || dt > 100 ? velocity : this.speed + weight * (velocity - this.speed)
    this.x = e.clientX
    this.last = e.timeStamp
  }

  release(e: PointerEvent) {
    const idle = e.timeStamp - this.last
    if (idle > 90 || Math.abs(this.speed) < .004 || this.reduced.matches) {
      this.stop()
      return false
    }
    this.speed = Math.max(-.016, Math.min(.016, this.speed)) * Math.exp(-idle / 100)
    this.last = performance.now()
    this.spinning = true
    return true
  }

  step(now: number) {
    if (!this.spinning) return 0
    const dt = Math.max(0, now - this.last)
    if (dt > 350 || document.hidden || document.querySelector('dialog[open]') ||
        this.reduced.matches) {
      this.stop()
      return 0
    }
    this.last += dt
    const decay = Math.exp(-dt / 370)
    const delta = this.speed * 370 * (1 - decay)
    this.speed *= decay
    if (Math.abs(this.speed) < .00014) this.stop()
    return delta
  }

  get active() { return this.spinning }

  stop() {
    this.speed = 0
    this.spinning = false
  }
}
