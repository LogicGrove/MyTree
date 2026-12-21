import { compact, flatOrbit, paintBackdrop } from './backdrop'
import { tree } from './art'
import type { Ornament } from './api'
import type { createViewer } from './spatial'

type Viewer = ReturnType<typeof createViewer>
let viewer: Viewer | null | undefined
let loading: Promise<Viewer> | undefined

// The invitation and SVG never depend on the 3D bundle or a working GPU.
function loadViewer() {
  if (import.meta.env.VITE_FLAT_ONLY || !window.WebGL2RenderingContext || !window.ResizeObserver ||
      !window.PointerEvent || !CSS.supports('aspect-ratio', '1') || !CSS.supports('height', '1svh')) {
    return null
  }
  const canvas = document.createElement('canvas')
  const context = canvas.getContext('webgl2', {alpha:true, antialias:!compact})
  if (!context) return null
  return import('./spatial').then(({createViewer}) => createViewer(canvas,context))
}

export function showTreeModel(host:HTMLElement,items:Ornament[],interactive:boolean,design=0,focusNew=false, paletteItems: readonly Ornament[] = items) {
  paintBackdrop(paletteItems, design)
  host.innerHTML=tree(items,interactive,design)
  const root=host.querySelector<HTMLElement>('.tree')!
  function mount(model: Viewer) {
    if (!host.contains(root)) return
    viewer=model
    model.mount(root, items, Number(root.dataset.design), focusNew)
  }
  function fallback(error: unknown) {
    viewer=null
    if (!host.contains(root)) return
    console.warn('Se usará la ilustración del árbol.',error)
    document.body.classList.remove('explore')
    root.classList.remove('spatial')
    root.querySelector('canvas')?.remove()
    host.querySelector('.view-tools')?.remove()
    root.querySelectorAll<HTMLElement>('.ornament').forEach(marker => {
      marker.hidden=false
      if (marker.dataset.original) marker.style.cssText=marker.dataset.original
    })
    flatOrbit(root)
  }
  try {
    if (viewer) return mount(viewer)
    flatOrbit(root)
    if (viewer === null) return
    const pending = loading || loadViewer()
    if (!pending) { viewer=null; return }
    loading=pending
    void pending.then(mount).catch(fallback)
  } catch (error) { fallback(error) }
}

export function previewBauble(i:number,signal:AbortSignal) {
  const orbit=document.querySelector<HTMLElement>('.orbit')
  if (orbit) viewer?.preview(orbit,i,signal)
}

export function leaveViewer() {
  viewer?.leave()
  viewer?.reset()
}

