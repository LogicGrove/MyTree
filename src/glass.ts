import { watchMedia } from './compat'
// A small vector field bends only the backdrop around the rounded edge.
export function setupGlass() {
  const panel = document.querySelector<HTMLElement>('.panel')!
  if (!CSS.supports('backdrop-filter', 'url(#lens)') || !window.ResizeObserver) return
  const reduce = matchMedia('(prefers-reduced-transparency: reduce), (forced-colors: active)')
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  const svgElement = (name: keyof SVGElementTagNameMap, attrs: Record<string, string>) => {
    const element = document.createElementNS('http://www.w3.org/2000/svg', name)
    for (const [key, value] of Object.entries(attrs)) element.setAttribute(key, value)
    return element
  }
  const svg = svgElement('svg', { width: '0', height: '0', 'aria-hidden': 'true' })
  svg.style.position = 'absolute'
  const filter = svgElement('filter', {
    id: 'lens', x: '0%', y: '0%', width: '100%', height: '100%', 'color-interpolation-filters': 'sRGB',
  })
  const image = svgElement('feImage', { width: '100%', height: '100%', preserveAspectRatio: 'none', result: 'map' })
  const lens = svgElement('feDisplacementMap', {
    in: 'SourceGraphic', in2: 'map', scale: '20', xChannelSelector: 'R', yChannelSelector: 'G',
  })
  filter.append(image, lens)
  svg.append(filter)
  document.body.append(svg)

  let previous = ''
  function draw() {
    if (reduce.matches || !ctx) {
      panel.classList.remove('refract')
      return
    }
    const width = panel.offsetWidth
    const height = panel.offsetHeight
    // Keep the last texture while the tree viewer hides the panel.
    if (!width || !height) return
    const radius = parseFloat(getComputedStyle(panel).borderTopLeftRadius)
    const key = [width, height, radius].join('/')
    if (key === previous) {
      panel.classList.add('refract')
      return
    }

    const scale = Math.min(.5, 192 / Math.max(width, height))
    const w = canvas.width = Math.ceil(width * scale)
    const h = canvas.height = Math.ceil(height * scale)
    const r = radius * scale
    const map = ctx.createImageData(w, h)
    // Neutral RG channels in the flat centre. Only the rim needs a distance.
    map.data.fill(128)
    for (let i = 3; i < map.data.length; i += 4) map.data[i] = 255
    for (let y = 0; y < h; y++) {
      const dy = y - Math.max(r, Math.min(h - r, y))
      for (let x = 0; x < w; x++) {
        const dx = x - Math.max(r, Math.min(w - r, x))
        if (!dx && !dy) continue
        const distance = Math.sqrt(dx * dx + dy * dy)
        const t = Math.max(0, Math.min(1, (distance - r) / (20 * scale) + 1))
        const strength = t * t * (3 - 2 * t) * 112 / distance
        const i = (y * w + x) * 4
        map.data[i] = 128 - dx * strength
        map.data[i + 1] = 128 - dy * strength
      }
    }
    ctx.putImageData(map, 0, 0)
    image.setAttribute('href', canvas.toDataURL())
    previous = key
    panel.classList.add('refract')
  }
  new ResizeObserver(draw).observe(panel)
  watchMedia(reduce, draw)
}
