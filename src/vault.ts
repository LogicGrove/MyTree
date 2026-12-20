import { CompactEncrypt, base64url, compactDecrypt, exportJWK, generateKeyPair } from 'jose'
import type { Note } from './api'

const encode = (value: string) => new TextEncoder().encode(value)
const decode = (bytes: Uint8Array) => JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes))
const json = (value: unknown) => encode(JSON.stringify(value))
export const publicPattern = /^[\w-]{43}\.[\w-]{43}$/
const keyPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/
export const validSecrets = (key: string, d: string) => keyPattern.test(key) && /^[\w-]{43}$/.test(d)
export type Secrets = { key: string; d: string }

// The API gets the authorisation token on owner requests. It never needs the
// private EC scalar d. The public coordinates are sufficient to leave notes.
export async function makeKeys() {
  const { privateKey } = await generateKeyPair('ECDH-ES', { crv: 'P-256', extractable: true })
  const { x, y, d } = await exportJWK(privateKey)
  if (!x || !y || !d) throw new Error('No se pudo crear tu clave.')
  return { publicKey: x + '.' + y, key: crypto.randomUUID(), d }
}

function recipient(publicKey: string) {
  if (!publicPattern.test(publicKey)) throw new Error('Clave pública no válida.')
  const [x,y] = publicKey.split('.')
  return { kty: 'EC', crv: 'P-256', x, y }
}

function validNote(note: Note) {
  return typeof note?.author === 'string' && note.author.trim() && note.author.length <= 32 &&
    typeof note.message === 'string' && note.message.trim() && note.message.length <= 600
}

export const validOrnament = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 26

export async function sealNote(publicKey: string, code: string, color: string, note: Note, ornament?: number) {
  if (!validNote(note)) throw new Error('Escribe tu nombre y un mensaje.')
  if (ornament !== undefined && !validOrnament(ornament)) throw new Error('Adorno no válido.')
  const key = recipient(publicKey)
  const header = { alg: 'ECDH-ES', enc: 'A256GCM' }
  const label = { code, color, author: note.author.trim() }
  // The owner can open the separate label while SQL still withholds the note.
  const sender = await new CompactEncrypt(json(label)).setProtectedHeader(header).encrypt(key)
  const bytes = json({ ...label, message: note.message.trim() })
  const envelope = await new CompactEncrypt(bytes).setProtectedHeader({ ...header, ornament, sender }).encrypt(key)
  if (envelope.length > 6000) throw new Error('El mensaje ocupa demasiado. Prueba a acortarlo.')
  return envelope
}

async function decrypt(publicKey: string, d: string, envelope: string) {
  const { plaintext } = await compactDecrypt(envelope, { ...recipient(publicKey), d }, {
    keyManagementAlgorithms: ['ECDH-ES'], contentEncryptionAlgorithms: ['A256GCM'],
  })
  return decode(plaintext)
}

export async function openSender(publicKey: string, d: string, code: string, color: string, sender: string): Promise<string> {
  const label = await decrypt(publicKey, d, sender)
  if (label?.code !== code || label.color !== color || typeof label.author !== 'string' ||
      !label.author.trim() || label.author.length > 32 || 'message' in label) throw new Error('Nombre no válido.')
  return label.author.trim()
}

export async function openNote(publicKey: string, d: string, code: string, color: string, envelope: string): Promise<Note> {
  const note = await decrypt(publicKey, d, envelope)
  if (!validNote(note) || note.code !== code || note.color !== color) throw new Error('Nota no válida.')
  return { author: note.author, message: note.message }
}

// One PBKDF2-SHA512 block yields two separate 256-bit values. Only the login
// proof is sent to the server. The second half protects the recovery bundle.
export async function credentials(username: string, password: string) {
  const handle = username.trim().toLowerCase()
  if (!/^[a-z0-9_]{3,24}$/.test(handle)) throw new Error('Usa de 3 a 24 letras sin tildes, números o guiones bajos.')
  if (password.length < 12 || password.length > 128 || !password.trim()) {
    throw new Error('Utiliza una contraseña de 12 a 128 caracteres.')
  }
  const material = await crypto.subtle.importKey('raw', encode(password), 'PBKDF2', false, ['deriveBits'])
  const bytes = new Uint8Array(await crypto.subtle.deriveBits({
    name: 'PBKDF2', hash: 'SHA-512', iterations: 220000, salt: encode('MyTree account v1/' + handle),
  }, material, 512))
  return { handle, proof: base64url.encode(bytes.subarray(0,32)), wrappingKey: bytes.slice(32) }
}

export async function wrap({key, d}: Secrets, wrappingKey: Uint8Array) {
  return new CompactEncrypt(json({key,d})).setProtectedHeader({ alg:'dir', enc:'A256GCM' }).encrypt(wrappingKey)
}

export async function unwrap(wrapped: string, wrappingKey: Uint8Array): Promise<Secrets> {
  const { plaintext } = await compactDecrypt(wrapped, wrappingKey, {
    keyManagementAlgorithms: ['dir'], contentEncryptionAlgorithms: ['A256GCM'],
  })
  const { key, d } = decode(plaintext)
  if (!validSecrets(key,d)) throw new Error('No se pudo abrir la cuenta.')
  return { key, d }
}

