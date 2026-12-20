import { Momentum } from './momentum'
import { compact, flatOrbit, paintBackdrop, turnBackdrop } from './backdrop'
import * as T from 'three'
import { makeBauble } from './baubles'
import { makeFir } from './fir'
import { decorations, studio } from './decor'
import { tree } from './art'
import type { Ornament } from './api'

const pi = Math.PI
const clamp = T.MathUtils.clamp
const glyph = (path:string) => `<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${path}"/></svg>`

function createViewer(canvas: HTMLCanvasElement, context: WebGL2RenderingContext) {
  const renderer = new T.WebGLRenderer({canvas,context,alpha:true,antialias:!compact})
  renderer.toneMapping=T.ACESFilmicToneMapping
  renderer.toneMappingExposure=1.15
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(30,1,.1,80)
  studio(scene)
  const fir = makeFir(compact)
  const decor = decorations(compact)
  const balls = new T.Group()
  scene.add(fir.group,decor.group,balls)
  canvas.tabIndex = 0
  canvas.setAttribute('aria-label','Árbol en 3D. Arrastra o usa las flechas para girar. Pulsa más o menos para ampliar o reducir.')
  const tools = document.createElement('div')
  tools.className = 'view-tools glass'
  tools.innerHTML = `<button aria-label="Alejar" title="Alejar">${glyph('M5 12h14')}</button>
    <button aria-label="Centrar árbol" title="Centrar árbol">${glyph('M20 6v5h-5m5 0a8 8 0 1 0-2 7')}<span>360°</span></button>
    <button aria-label="Acercar" title="Acercar">${glyph('M5 12h14M12 5v14')}</button>
    <button aria-label="Siguiente bola" title="Siguiente bola">${glyph('M8 6a7 7 0 1 0 4 0M8 6V3h4v3M18 7l4 4-4 4')}</button>
    <button aria-label="Ampliar vista" title="Ampliar vista">${glyph('M4 10V4h6M14 4h6v6M20 14v6h-6M10 20H4v-6')}</button>`
  const [out,center,closer,next,expand] = tools.querySelectorAll('button')
  let root: HTMLElement
  let markers: HTMLElement[] = []
  let angle = 0, zoom = 1, focus = 3.00
  const eyeHeight = 3.35
  let expanded: 'none' | 'auto' | 'manual' = 'none'
  let design = 0, index = 0, frame = 0
  let width = 0, height = 0
  const eye = new T.Vector3()
  const point = new T.Vector3()

  const spin = new Momentum()
  function render(now = performance.now()) {
    frame = 0
    if (!canvas.isConnected || context.isContextLost()) return
    width = canvas.clientWidth
    height = canvas.clientHeight
    if (!width || !height) return
    const dpr = Math.min(window.devicePixelRatio || 1, compact ? 1.25 : 2, (compact ? 850 : 1500)/Math.max(width,height))
    const w = Math.round(width*dpr), h = Math.round(height*dpr)
    if (canvas.width!==w || canvas.height!==h) renderer.setSize(w,h,false)
    if (spin.active) {
      angle = (angle + spin.step(now)) % (2*pi)
      root.toggleAttribute('data-spinning', spin.active)
      if (spin.active) draw()
    }
    camera.aspect = w/h
    const distance = Math.max(3.83,2.50/camera.aspect)/Math.tan(pi/12)/zoom
    camera.position.set(distance*Math.sin(angle),eyeHeight,distance*Math.cos(angle))
    camera.lookAt(0,focus,0)
    camera.updateProjectionMatrix()
    renderer.render(scene,camera)
    turnBackdrop(angle)
    canvas.dataset.elevation = String(Math.round(Math.atan2(eyeHeight-3.00,distance)*180/pi))
    canvas.dataset.eyeHeight = String(eyeHeight)
    canvas.dataset.azimuth = String(Math.round(angle*180/pi))
    canvas.dataset.zoom = zoom.toFixed(2)
    if (zoom<=1 && document.activeElement===out) center.focus({preventScroll:true})
    out.disabled = zoom<=1
    closer.disabled = zoom>=2.6
    // Buttons stay over the real attachment points, including after a pinch or a resize.
    markers.forEach((marker,i)=>{
      const ball = balls.children[i]
      const pos = ball.position
      const facing = (pos.x*Math.sin(angle)+pos.z*Math.cos(angle))/Math.hypot(pos.x,pos.z)
      eye.copy(pos).applyMatrix4(camera.matrixWorldInverse)
      point.copy(pos).project(camera)
      marker.hidden = facing < -.4 || Math.abs(point.x)>1 || Math.abs(point.y)>1
      const size = height*ball.scale.x/(-eye.z*Math.tan(pi/12))
      marker.style.cssText = `left:${(1+point.x)*50}%;top:${(1-point.y)*50}%;width:${Math.max(44,size)}px;z-index:${Math.round(1000+eye.z*20)}`
    })
  }
  function draw() {
    if (!frame) frame = requestAnimationFrame(render)
  }
  function lighting() {
    const night = document.body.classList.contains('night')
    scene.environmentIntensity=night ? .60 : 1.05
    for (const light of scene.children) if(light instanceof T.DirectionalLight || light instanceof T.HemisphereLight) {
      if(light.userData.dayIntensity===undefined) light.userData.dayIntensity=light.intensity
      light.intensity=light.userData.dayIntensity*(night ? .42 : 1)
    }
    fir.tint(design%4,night)
    decor.update(design,night)
    canvas.dataset.lighting = night ? 'night' : 'day'
    draw()
  }
  new MutationObserver(()=>{
    if (document.body.classList.contains('night') !== (canvas.dataset.lighting==='night')) lighting()
  }).observe(document.body,{attributes:true,attributeFilter:['class']})
  new ResizeObserver(()=>{
    if (width!==canvas.clientWidth || height!==canvas.clientHeight) draw()
  }).observe(canvas)
  canvas.addEventListener('webglcontextlost',event=>{
    event.preventDefault()
    stopSpin()
    input.abort()
    root.classList.remove('spatial')
    flatOrbit(root)
    markers.forEach((marker,i)=>{
      marker.hidden=false
      marker.style.cssText=marker.dataset.original!
    })
    tools.hidden=true
    canvas.hidden=true
    closeExpanded()
  })
  canvas.addEventListener('webglcontextrestored',()=>{
    canvas.hidden=tools.hidden=false
    root.classList.remove('flat')
    root.onpointerdown=root.onpointermove=root.onpointerup=root.onpointercancel=root.onlostpointercapture=null
    root.classList.add('spatial')
    gestures()
    draw()
  })
  function stopSpin() {
    spin.stop()
    root.removeAttribute('data-spinning')
  }
  function reset() {
    stopSpin()
    angle=0
    zoom=1
    focus=3.00
    index=0
    if (expanded==='auto') setExpanded('none')
    draw()
  }
  function move(dx:number,dy:number) {
    angle = (angle-dx*2*pi/canvas.clientWidth)%(2*pi)
    if (zoom>1) focus = clamp(focus + dy*5/zoom/canvas.clientHeight,.8,5.75)
    draw()
  }
  // Keep the same canvas and its pointer captures throughout the transition.
  // Any close-up opens the whole viewport, never a cropped editor thumbnail.
  function syncExpansion() {
    if (zoom>1 && expanded==='none') setExpanded('auto')
    else if (zoom===1 && expanded==='auto' && !pointers.size) setExpanded('none')
  }
  function magnify(ratio:number, y=0) {
    stopSpin()
    const before = zoom
    zoom = clamp(zoom*ratio,1,2.6)
    if (zoom<1.015) zoom=1
    focus = zoom===1 ? 3.00 : clamp(focus + y*7*(1/before-1/zoom),.8,5.75)
    syncExpansion()
    draw()
  }
  function setExpanded(mode: typeof expanded) {
    stopSpin()
    expanded=mode
    const open=mode!=='none'
    document.body.classList.toggle('explore',open)
    const label = open ? 'Salir de la vista ampliada' : 'Ampliar vista'
    expand.setAttribute('aria-label',label)
    expand.setAttribute('aria-expanded',String(open))
    expand.title=label
    expand.innerHTML = glyph(open ? 'M6 6l12 12M6 18L18 6' : 'M4 10V4h6M14 4h6v6M20 14v6h-6M10 20H4v-6')
    draw()
  }
  function closeExpanded() {
    if (expanded==='none') return
    setExpanded('none')
    reset()
    if (document.activeElement===out && out.disabled) expand.focus({preventScroll:true})
  }
  expand.setAttribute('aria-expanded','false')
  window.addEventListener('keydown',e=>{
    if (e.key==='Escape' && !document.querySelector('dialog[open]')) closeExpanded()
  })
  expand.onclick=()=>expanded==='none' ? setExpanded('manual') : closeExpanded()
  out.onclick=()=>magnify(1/1.3)
  closer.onclick=()=>magnify(1.3)
  center.onclick=reset
  function aim(i:number) {
    stopSpin()
    const p = balls.children[i].position
    angle=Math.atan2(p.x,p.z)
    focus=p.y
    zoom=2
    index=i
    syncExpansion()
    draw()
  }
  next.onclick=()=>aim((index+1)%balls.children.length)
  canvas.onkeydown=e=>{
    stopSpin()
    const commands: Record<string,()=>void> = {
      ArrowRight:()=>move(-canvas.clientWidth/12,0), ArrowLeft:()=>move(canvas.clientWidth/12,0),
      ArrowUp:()=>move(0,canvas.clientHeight/18), ArrowDown:()=>move(0,-canvas.clientHeight/18),
      '+':()=>magnify(1.2), '=':()=>magnify(1.2), '-':()=>magnify(1/1.2), Home:reset,
    }
    if(Object.hasOwn(commands,e.key)) { e.preventDefault(); commands[e.key]() }
  }
  const pointers = new Map<number,T.Vector2>()
  let dragged = false
  let travel = 0, multi = false
  let input = new AbortController()
  function gestures() {
    stopSpin()
    input.abort()
    pointers.clear()
    input = new AbortController()
    const signal=input.signal
    root.addEventListener('wheel',e=>{
      if(e.ctrlKey) return
      e.preventDefault()
      const box = canvas.getBoundingClientRect()
      magnify(Math.exp(-clamp(e.deltaY,-150,150)*.002),.5-(e.clientY-box.top)/box.height)
    },{passive:false,signal})
    root.addEventListener('pointerdown',e=>{
      if(e.button!==0) return
      stopSpin()
      if(!pointers.size) { dragged=false; travel=0; multi=false; spin.start(e) }
      const target = e.target as HTMLElement
      target.setPointerCapture(e.pointerId)
      pointers.set(e.pointerId,new T.Vector2(e.clientX,e.clientY))
      if(pointers.size>1) dragged=multi=true
    },{signal})
    root.addEventListener('pointermove',e=>{
      const previous=pointers.get(e.pointerId)
      if(!previous) return
      const dx=e.clientX-previous.x, dy=e.clientY-previous.y
      travel+=Math.hypot(dx,dy)
      if(travel>6) dragged=true
      if(pointers.size===1) spin.sample(e,canvas.clientWidth)
      if(pointers.size===2) {
        const other = [...pointers.values()].find(p=>p!==previous)!
        const length = other.distanceTo(previous)
        previous.set(e.clientX,e.clientY)
        if(length>8) {
          const box=canvas.getBoundingClientRect()
          magnify(other.distanceTo(previous)/length,.5-((previous.y+other.y)*.5-box.top)/box.height)
          if (zoom>1) {
            const span = 2*Math.max(3.83,2.50/(box.width/box.height))/zoom
            focus=clamp(focus+dy*.5*span/box.height,.8,5.75)
          }
        }
      } else {
        previous.set(e.clientX,e.clientY)
        if(dragged) move(dx,dy)
      }
    },{signal})
    for (const type of ['pointerup','pointercancel','lostpointercapture'] as const) {
      root.addEventListener(type,e=>{
        if (!pointers.delete(e.pointerId)) return
        if (!pointers.size && type==='pointerup' && dragged && !multi && spin.release(e)) {
          root.setAttribute('data-spinning','')
          draw()
        } else stopSpin()
        if (!pointers.size) syncExpansion()
      },{signal})
    }
    root.addEventListener('click',e=>{
      if(dragged && e.detail) { e.preventDefault(); e.stopPropagation() }
    },{signal,capture:true})
  }

  return {
    mount(container:HTMLElement,items:Ornament[],value:number,focusNew:boolean) {
      root=container
      markers=Array.from(root.querySelectorAll<HTMLElement>('.ornament'))
      design=value
      // A new page or removal changes which note occupies each anchor.
      if (items.length || balls.children.length) {
        closeExpanded()
        reset()
      }
      balls.clear()
      items.forEach((item,i)=>{
        const ball=makeBauble(item.color,i,item.ornament)
        const radius = .225
        ball.position.copy(fir.anchors[i])
        ball.position.y-=radius*1.9
        ball.rotation.y = Math.atan2(ball.position.x,ball.position.z)
        ball.scale.setScalar(radius)
        balls.add(ball)
        markers[i].dataset.original=markers[i].style.cssText
      })
      if (focusNew && items.length) {
        index=items.length-1
        angle=balls.children[index].rotation.y
      }
      next.hidden=!items.length
      root.prepend(canvas)
      root.after(tools)
      const active=!context.isContextLost()
      canvas.hidden=tools.hidden=!active
      root.classList.toggle('spatial',active)
      if (active) gestures()
      else flatOrbit(root)
      lighting()
      if (frame) cancelAnimationFrame(frame)
      render()
    },
    preview(orbit:HTMLElement,i:number,signal:AbortSignal) {
      const current = balls.children[i]
      if (!current || context.isContextLost()) return
      const model=current.clone()
      model.position.set(0,0,0)
      model.rotation.set(0,0,0)
      model.scale.setScalar(1)
      const closeUp = new T.Scene()
      closeUp.environment=scene.environment
      closeUp.environmentIntensity=scene.environmentIntensity
      closeUp.environmentRotation.copy(scene.environmentRotation)
      for(const light of scene.children) if(light instanceof T.Light) closeUp.add(light.clone())
      closeUp.add(model)
      const portrait=new T.PerspectiveCamera(30,1,.1,20)
      portrait.position.set(0,.35,5.94)
      portrait.lookAt(0,.35,0)
      const inset=document.createElement('canvas')
      inset.width=inset.height=320
      const ctx=inset.getContext('2d')
      if(!ctx) return
      // Render just the turning ornament, without redrawing the entire fir.
      const target = new T.WebGLRenderTarget(320,320,{colorSpace:T.SRGBColorSpace,samples:2})
      signal.addEventListener('abort',()=>target.dispose(),{once:true})
      const image = ctx.createImageData(320,320)
      const pixels = new Uint8Array(image.data.buffer)
      const paint=()=>{
        if(signal.aborted || context.isContextLost()) return
        renderer.setRenderTarget(target)
        try {
          renderer.render(closeUp,portrait)
          renderer.readRenderTargetPixels(target,0,0,320,320,pixels)
          ctx.putImageData(image,0,0)
        } finally {
          renderer.setRenderTarget(null)
        }
      }
      paint()
      orbit.replaceChildren(inset)
      let x=0, pending=0
      inset.onpointerdown=e=>{ x=e.clientX; inset.setPointerCapture(e.pointerId) }
      inset.onpointermove=e=>{
        if(!inset.hasPointerCapture(e.pointerId)) return
        model.rotation.y+=(e.clientX-x)*.04
        x=e.clientX
        if(!pending) pending=requestAnimationFrame(()=>{pending=0;paint()})
      }
    },
    reset,
    leave:closeExpanded
  }
}

let viewer: ReturnType<typeof createViewer> | null | undefined
export function showTreeModel(host:HTMLElement,items:Ornament[],interactive:boolean,design=0,focusNew=false, paletteItems: readonly Ornament[] = items) {
  paintBackdrop(paletteItems, design)
  host.innerHTML=tree(items,interactive,design)
  const root=host.querySelector<HTMLElement>('.tree')!
  try {
    if (viewer===undefined) {
      const canvas=document.createElement('canvas')
      const context=canvas.getContext('webgl2',{alpha:true,antialias:!compact})
      viewer=context ? createViewer(canvas,context) : null
    }
    if (viewer) viewer.mount(root,items,Number(root.dataset.design),focusNew)
    else flatOrbit(root)
  } catch (error) {
    console.warn('Se usará la ilustración del árbol.',error)
    viewer=null
    document.body.classList.remove('explore')
    host.innerHTML=tree(items,interactive,design)
    flatOrbit(host.querySelector<HTMLElement>('.tree')!)
  }
}

export function previewBauble(i:number,signal:AbortSignal) {
  const orbit=document.querySelector<HTMLElement>('.orbit')
  if (orbit) viewer?.preview(orbit,i,signal)
}

export function leaveViewer() {
  viewer?.leave()
  viewer?.reset()
}

