export type Access = { code: string; key?: string }
export type Ornament = { id: string; color: 'ruby' | 'gold' | 'ice' | 'rose' }
export type Tree = { name: string; opensAt: string; zone: string; open: boolean; items: Ornament[] }
export type Note = { author: string; message: string }

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
export const local = import.meta.env.DEV && !url && !key
export const demo = !local && !url && !key

const errors: Record<string, string> = {
  missing: 'Árbol no encontrado',
  denied: 'El enlace privado no es válido.',
  invalid: 'Revisa los datos e inténtalo de nuevo.',
  locked: 'Tu árbol sigue cerrado hasta Navidad.',
}

async function rpc<T>(operation: string, payload: Access | Record<string, unknown>): Promise<T> {
  if (!local && (!url || !key?.startsWith('sb_publishable_'))) {
    throw new Error('Falta configurar la conexión con Supabase.')
  }
  const response = await fetch(`${local ? '' : url.replace(/\/$/, '')}/rest/v1/rpc/mytree`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(!local && { apikey: key }) },
    body: JSON.stringify({ operation, payload }),
  }).catch(() => { throw new Error('Sin conexión. Vuelve a intentarlo.') })
  const data = await response.json().catch(() => null)
  if (!response.ok || data === null) {
    throw new Error(errors[data?.message] ?? 'No se pudo completar la operación. Inténtalo de nuevo.')
  }
  return data
}

export const api = {
  create: (name: string) => rpc<Required<Access>>('create', {
    name, zone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
  }),
  view: (access: Access) => rpc<Tree>('view', access),
  send: (code: string, note: Note, color: string) => rpc('send', { code, ...note, color }),
  read: (access: Access, id: string) => rpc<Note>('read', { ...access, id }),
  remove: (access: Access, id: string) => rpc('remove', { ...access, id }),
  delete: (access: Access) => rpc('delete', access),
}
