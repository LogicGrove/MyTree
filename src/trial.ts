import type { Note, Ornament, Tree } from './api'
import { randomId, validOrnament } from './vault'

// Trial data never uses a real tree code, key or network request.
type Draft = { name: string; design: number; items: (Note & Ornament)[] }
const slot = 'MyTree:trial:v1'

export function saved(): Draft | null {
  try {
    const raw = localStorage.getItem(slot)
    if (!raw) return null
    const draft: Draft = JSON.parse(raw)
    if (typeof draft.name !== 'string' || !Array.isArray(draft.items) ||
        !draft.items.every(item => ['ruby','gold','ice','rose'].includes(item.color))) return null
    for (const item of draft.items) if (!validOrnament(item.ornament)) delete item.ornament
    return draft
  } catch { return null }
}

function current() {
  const draft = saved()
  if (!draft) throw new Error('No hay un árbol de prueba en este navegador.')
  return draft
}

function save(draft: Draft | null) {
  try {
    if (draft) localStorage.setItem(slot, JSON.stringify(draft))
    else localStorage.removeItem(slot)
  } catch { throw new Error('No se pudo guardar la prueba. Revisa el almacenamiento del navegador.') }
}

export const trial = {
  create(name: string, design: number) {
    if (!name.trim()) throw new Error('Escribe tu nombre.')
    if (saved()) throw new Error('Ya tienes una prueba. Vuelve al inicio para continuarla.')
    save({ name: name.trim(), design, items: [] })
  },
  redesign(design: number) { save({ ...current(), design }) },
  view(): Tree {
    return { ...current(), open: true, opensAt: '', zone: '' }
  },
  send(note: Note, color: Ornament['color'], ornament?: number) {
    if (!note.author.trim() || !note.message.trim()) throw new Error('Escribe tu nombre y un mensaje.')
    if (ornament !== undefined && !validOrnament(ornament)) throw new Error('Adorno no válido.')
    const draft = current()
    draft.items.push({ id: randomId(), ...note, color, ornament })
    save(draft)
  },
  read(id: string) {
    const note = current().items.find(item => item.id === id)
    if (!note) throw new Error('Esta nota ya no existe.')
    return note
  },
  remove(id: string) {
    const draft = current()
    save({ ...draft, items: draft.items.filter(item => item.id !== id) })
  },
  delete() { save(null) },
}

