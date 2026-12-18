// A small vector field bends only the backdrop around the rounded edge.
// The texture is rebuilt on size changes, never during idle animation.
export function setupGlass() {
  const panel = document.querySelector<HTMLElement>('.panel')!
  if (!CSS.supports('backdrop-filter', 'url(#lens)') || !window.ResizeObserver) return
  const reduce = matchMedia('(prefers-reduced-transparency: reduce)')
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const defs = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  defs.setAttribute('width','0')
  defs.setAttribute('height','0')
  defs.style.position = 'absolute'
  defs.setAttribute('aria-hidden','true')
  defs.innerHTML = `<defs><filter id="lens" x="0%" y="0%" width="100%" height="100%" color-interpolation-filters="sRGB">
    <feImage width="100%" height="100%" preserveAspectRatio="none" result="map"/>
    <feDisplacementMap in="SourceGraphic" in2="map" scale="22" xChannelSelector="R" yChannelSelector="G"/>
  </filter></defs>`
  document.body.append(defs)
  function draw() {
    panel.classList.remove('refract')
    if (reduce.matches || !ctx) return
    const scale = Math.min(.5, 240/Math.max(panel.offsetWidth, panel.offsetHeight))
    const w = canvas.width = Math.ceil(panel.offsetWidth*scale)
    const h = canvas.height = Math.ceil(panel.offsetHeight*scale)
    if (!w || !h) return
    const r = parseFloat(getComputedStyle(panel).borderRadius)*scale
    const map = ctx.createImageData(w,h)
    for (let y=0; y<h; y++) for (let x=0; x<w; x++) {
      const dx = x - Math.max(r, Math.min(w-r,x))
      const dy = y - Math.max(r, Math.min(h-r,y))
      const distance = Math.sqrt(dx*dx+dy*dy)
      const strength = distance ? Math.max(0, (distance-r)/(18*scale)+1)**2 * 116/distance : 0
      const i = (y*w+x)*4
      map.data[i] = 128-dx*strength
      map.data[i+1] = 128-dy*strength
      map.data[i+3] = 255
    }
    ctx.putImageData(map,0,0)
    defs.querySelector('feImage')!.setAttribute('href',canvas.toDataURL())
    panel.classList.add('refract')
  }
  new ResizeObserver(draw).observe(panel)
  reduce.addEventListener('change',draw)
}
