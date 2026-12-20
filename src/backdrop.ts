import type { Ornament } from './api'

const hues = { ruby: 349, gold: 39, ice: 203, rose: 319 } satisfies Record<Ornament['color'], number>
const treeHues = [157, 265, 211, 325]
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
const device = navigator as Navigator & {
  deviceMemory?: number
  connection?: { saveData?: boolean; effectiveType?: string }
}
const slow = device.connection?.saveData || ['slow-2g', '2g', '3g'].includes(device.connection?.effectiveType || '')
export const compact = Boolean(slow || (device.deviceMemory ?? 8) <= 4 || (device.hardwareConcurrency || 8) <= 4)

function backdrop() {
  return document.querySelector<HTMLElement>('#landscape')!
}

export function paintBackdrop(items: readonly Ornament[], design: number) {
  const counts = { ruby: 0, gold: 0, ice: 0, rose: 0 }
  for (const { color } of items) counts[color]++
  const colors = (Object.keys(counts) as Ornament['color'][])
    .filter(color => counts[color] > 0)
    .sort((a, b) => counts[b] - counts[a])
  const empty = treeHues[design % treeHues.length] ?? treeHues[0]
  const background = backdrop()
  background.dataset.palette = colors.join(' ') || 'tree'
  for (const [index, fallback] of [empty, colors.length ? hues[colors[0]] : 38, empty, empty].entries()) {
    const color = colors[index]
    background.style.setProperty(`--hue-${index}`, String(color ? hues[color] : fallback))
  }
}

export function turnBackdrop(angle: number) {
  const orbit = reducedMotion.matches ? 0 : angle
  backdrop().style.setProperty('--drift-x', `${Math.sin(orbit) * 11}%`)
  backdrop().style.setProperty('--drift-y', `${(1 - Math.cos(orbit)) * 4}%`)
}

reducedMotion.addEventListener('change', () => turnBackdrop(0))

// Dragging the illustration still moves the background when WebGL is unavailable.
export function flatOrbit(root: HTMLElement) {
  turnBackdrop(0)
  let origin = 0, start = 0, angle = 0
  root.classList.add('flat')
  root.onpointerdown = event => {
    if (!event.isPrimary || event.button !== 0 || (event.target as Element).closest('button')) return
    root.setPointerCapture(event.pointerId)
    start = event.clientX
    origin = angle
  }
  root.onpointermove = event => {
    if (!root.hasPointerCapture(event.pointerId)) return
    angle = origin - (event.clientX - start) * Math.PI * 2 / root.clientWidth
    turnBackdrop(angle)
  }
}
