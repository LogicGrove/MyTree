// Christmas Is Here · Sam Schad / Juris Graphix, LLC · CC0, Blender Institute Archive.
// https://download.blender.org/archive/hdri/blendedskies/christmas-is-here/
// The 13500×6750 linear EXR is converted to sRGB WebP at build preparation time.
import chalet from './chalet.webp'
import small from './chalet-lite.webp'

const device = navigator as Navigator & {deviceMemory?:number;connection?:{saveData?:boolean; effectiveType?:string}}
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const slow = device.connection?.saveData || ['slow-2g','2g','3g'].includes(device.connection?.effectiveType || '')
export const compact = Boolean(slow || (device.deviceMemory ?? 8) <= 4 || (device.hardwareConcurrency || 8) <= 4)
let room: HTMLElement
let yaw = 0
let draw: ((angle: number) => void) | undefined
const tau = Math.PI * 2

// Bound both fields of view. A portrait screen shows a taller slice, never
// the poles. Keep the horizon level while the tree can tilt all the way up.
function view(width: number, height: number) {
  const ratio = width/height
  const y = Math.min(.94, 1.01/ratio)
  const x = y * ratio
  const center = ratio < 1 ? .5 - Math.atan(.86*x)/tau : .5
  return {x, y, center}
}

function resize(canvas: HTMLCanvasElement, limit: number) {
  const w = room.clientWidth, h = room.clientHeight
  const scale = Math.min(devicePixelRatio || 1, limit / Math.max(w,h))
  canvas.width = Math.max(1,Math.round(w*scale))
  canvas.height = Math.max(1,Math.round(h*scale))
  return view(canvas.width,canvas.height)
}

// One full-screen triangle. Rectilinear rays mean straight architectural
// edges stay straight, independent of screen shape and azimuth. Unwrapped
// longitude keeps derivatives continuous at the panorama's horizontal seam.
function project(image: HTMLImageElement) {
  const canvas = document.createElement('canvas')
  const gl = canvas.getContext('webgl2',{alpha:false, antialias:false,depth:false,stencil:false,powerPreference:'low-power'})
  if (!gl || gl.getParameter(gl.MAX_TEXTURE_SIZE)<image.naturalWidth) return software(image)
  const program = gl.createProgram()!
  function attach(kind:number, source:string) {
    const shader=gl!.createShader(kind)!
    gl!.shaderSource(shader,source)
    gl!.compileShader(shader)
    gl!.attachShader(program,shader)
    gl!.deleteShader(shader)
  }
  attach(gl.VERTEX_SHADER,`#version 300 es
    out vec2 pos;
    void main() {
      pos=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);
      gl_Position=vec4(pos,0.,1.);
    }`)
  attach(gl.FRAGMENT_SHADER,`#version 300 es
    precision highp float;
    uniform sampler2D pano;
    uniform vec2 span;
    uniform float heading;
    in vec2 pos;
    out vec4 color;
    void main(){
      vec2 p=pos*span;
      float u=heading+atan(p.x)/6.28318530718;
      float v=.5-atan(p.y-.22,sqrt(1.+p.x*p.x))/3.14159265359;
      color=texture(pano,vec2(u,v));
    }`)
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program,gl.LINK_STATUS)) return software(image)
  gl.useProgram(program)
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
  gl.generateMipmap(gl.TEXTURE_2D)
  const ext=gl.getExtension('EXT_texture_filter_anisotropic')
  if(ext) gl.texParameterf(gl.TEXTURE_2D,ext.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(4,gl.getParameter(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT)))
  const heading=gl.getUniformLocation(program,'heading')
  const span=gl.getUniformLocation(program,'span')
  room.replaceChildren(canvas)
  let frame = view(1,1)
  const paint = (angle:number)=>{
    gl.uniform1f(heading,frame.center-angle/tau)
    gl.drawArrays(gl.TRIANGLES,0,3)
  }
  const observer = new ResizeObserver(()=>{
    frame=resize(canvas,compact ? 850 : 1800)
    gl.viewport(0,0,canvas.width,canvas.height)
    gl.uniform2f(span,frame.x,frame.y)
    paint(reduced.matches ? 0 : yaw)
  })
  observer.observe(room)
  canvas.addEventListener('webglcontextlost',()=>{
    observer.disconnect()
    draw=software(image)
  },{once:true})
  return paint
}

// No GPU: precompute the projected texel positions once per resize, then
// rotation only offsets longitude. Source width is a power of two.
function software(image: HTMLImageElement) {
  const source = document.createElement('canvas')
  source.width=2048
  source.height=1024
  const src = source.getContext('2d')!
  src.imageSmoothingQuality='high'
  src.drawImage(image,0,0,2048,1024)
  const pixels=new Uint32Array(src.getImageData(0,0,2048,1024).data.buffer)
  const canvas=document.createElement('canvas')
  const ctx=canvas.getContext('2d')!
  room.replaceChildren(canvas)
  let render = (_angle:number)=>{}
  new ResizeObserver(()=>{
    const {x,y,center}=resize(canvas,900)
    const w=canvas.width, h=canvas.height
    const map=new Uint32Array(w*h)
    const dest=ctx.createImageData(w,h)
    const rgba=new Uint32Array(dest.data.buffer)
    for (let i=0;i<w;i++) {
      const px=((2*i+1)/w-1)*x
      const u=Math.floor((center+Math.atan(px)/tau)*2048)
      const norm=Math.hypot(1,px)
      for (let j=0;j<h;j++) {
        const py=(1-(2*j+1)/h)*y-.22
        const v=Math.floor((.5-Math.atan(py/norm)/Math.PI)*1024)
        map[j*w+i]=v*2048+u
      }
    }
    render=angle=>{
      const shift=Math.round(-angle/tau*2048)
      for(let i=0;i<map.length;i++) rgba[i]=pixels[(map[i]&~2047)|((map[i]+shift)&2047)]
      ctx.putImageData(dest,0,0)
    }
    render(reduced.matches ? 0 : yaw)
  }).observe(room)
  return (angle:number)=>render(angle)
}

export function orbitRoom(angle: number) {
  if(yaw===angle) return
  yaw = angle
  if(!reduced.matches) draw?.(angle)
}

export function setupRoom(host: HTMLElement) {
  room = document.createElement('div')
  room.className = 'room'
  room.dataset.detail = compact ? 'lite' : 'full'
  const image = new Image()
  image.onload = () => { draw=project(image) }
  image.onerror = () => {
    if (!compact) { image.onerror = null; image.src = small }
  }
  image.decoding = 'async'
  image.src = compact ? small : chalet
  host.replaceChildren(room)
  reduced.addEventListener('change',()=>draw?.(reduced.matches ? 0 : yaw))
}

// Even without WebGL the panoramic room can be visited by dragging the illustration.
export function flatOrbit(root: HTMLElement) {
  orbitRoom(0)
  let origin = 0, start = 0, drag = false
  root.classList.add('flat')
  root.onpointerdown = e => {
    if (!e.isPrimary || e.button !== 0 || (e.target as Element).closest('button')) return
    root.setPointerCapture(e.pointerId)
    start = e.clientX
    origin = yaw
    drag = true
  }
  root.onpointermove = e => {
    if (!drag || !root.hasPointerCapture(e.pointerId)) return
    orbitRoom(origin - (e.clientX - start)*Math.PI*2/root.clientWidth)
  }
  root.onlostpointercapture = () => { drag = false }
}
