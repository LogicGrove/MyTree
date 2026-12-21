import { credentials, makeKeys, openNote, publicPattern, sealNote, unwrap, validOrnament, wrap } from './vault'

export type Access = { code: string; key?: string; d?: string }
export type Ornament = { id: string; color: 'ruby' | 'gold' | 'ice' | 'rose'; ornament?: number; sender?: string }
export type Tree = { publicKey?: string; design: number; name: string; opensAt: string; zone: string; open: boolean; items: Ornament[] }
export type Note = { author: string; message: string }

const url = import.meta.env.VITE_API_URL
export const local = import.meta.env.DEV && !url
export const configured = local || Boolean(url)

export async function ready(): Promise<boolean> {
  if (!url) return local
  const abort = typeof AbortController !== 'undefined' ? new AbortController() : null
  const timer = setTimeout(() => abort?.abort(), 12000)
  try {
    const response = await fetch(url + '/ready', {
      credentials: 'omit', cache: 'no-store', redirect: 'error', referrerPolicy: 'no-referrer',
      signal: abort?.signal,
    })
    return response.ok && (await response.json()).ready === true
  } catch { return false }
  finally { clearTimeout(timer) }
}

const errors = new Map([
  ['unavailable', 'El servicio de árboles compartidos no está disponible. Inténtalo más tarde.'],
  ['missing', 'Árbol no encontrado'],
  ['denied', 'El enlace privado no es válido.'],
  ['invalid', 'Revisa los datos e inténtalo de nuevo.'],
  ['locked', 'Tu árbol sigue cerrado hasta Navidad.'],
  ['taken', 'Ese usuario ya existe. Elige otro o entra en tu cuenta.'],
  ['credentials', 'Usuario o contraseña incorrectos.'],
  ['full', 'Este árbol ya tiene 240 bolas.'],
  ['rate', 'Demasiados intentos. Espera un minuto y vuelve a probar.'],
])

async function rpc<T>(operation: string, payload: Record<string, unknown>): Promise<T> {
  const response = await fetch(`${url || ''}/rest/v1/rpc/mytree`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'omit',
    redirect: 'error',
    cache: 'no-store',
    referrerPolicy: 'no-referrer',
    body: JSON.stringify({ operation, payload }),
  }).catch(() => { throw new Error('Sin conexión. Vuelve a intentarlo.') })
  const data = await response.json().catch(() => null)
  if (!response.ok || data === null) {
    throw new Error(errors.get(data?.message) ?? 'No se pudo completar la operación. Inténtalo de nuevo.')
  }
  return data
}

function checkedCode(code: string) {
  if (typeof code !== 'string' || !/^[A-F0-9]{12}$/.test(code)) throw new Error('Código no válido.')
  return code
}

export const api = {
  async create(name: string, design: number, username: string, password: string) {
    const { key, d, publicKey } = await makeKeys()
    let account
    if (username || password) {
      const { handle, proof, wrappingKey } = await credentials(username, password)
      account = { handle, proof, wrapped: await wrap({key,d}, wrappingKey) }
    }
    const { code } = await rpc<{code:string}>('create', {
      name, design, key, publicKey, ...account, zone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
    })
    return { code: checkedCode(code), key, d }
  },
  async login(username: string, password: string) {
    const { handle, proof, wrappingKey } = await credentials(username, password)
    const { code, wrapped } = await rpc<{code:string;wrapped:string}>('login', { handle, proof })
    const secrets = await unwrap(wrapped, wrappingKey).catch(() => { throw new Error('No se pudo abrir la cuenta.') })
    return { code: checkedCode(code), ...secrets }
  },
  async view({ code, key }: Access) {
    const data = await rpc<Tree>('view', { code, key })
    if (!data.publicKey || !publicPattern.test(data.publicKey) || typeof data.name !== 'string' ||
      !Number.isInteger(data.design) || data.design < 0 || data.design > 35 || typeof data.open !== 'boolean' ||
      typeof data.zone !== 'string' || !Number.isFinite(Date.parse(data.opensAt)) ||
      !Array.isArray(data.items) || data.items.length > 240 ||
      !data.items.every(item => /^[a-f0-9-]{36}$/.test(item.id) && ['ruby','gold','ice','rose'].includes(item.color))) {
      throw new Error('No se pudo cargar el árbol.')
    }
    for (const item of data.items) if (!validOrnament(item.ornament)) delete item.ornament
    return data
  },
  async send(code: string, note: Note, color: string, publicKey: string, ornament?: number) {
    const envelope = await sealNote(publicKey, code, color, note, ornament)
    return rpc('send', { code, color, envelope })
  },
  async read({ code, key, d }: Access, {id,color}: Ornament, publicKey: string) {
    const { envelope } = await rpc<{envelope:string}>('read', { code, key, id })
    return openNote(publicKey, d!, code, color, envelope).catch(() => null)
  },
  remove: ({code,key}: Access, id: string) => rpc('remove', { code, key, id }),
  delete: ({code,key}: Access) => rpc('delete', { code, key }),
}

