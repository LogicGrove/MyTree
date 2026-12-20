import { createPublicKey } from 'node:crypto'
import { decodeProtectedHeader } from 'jose'
import { maxHeader, validOrnament } from './ornament.mjs'

const matches = (value, pattern) => typeof value === 'string' && pattern.test(value)
const uuid = value => matches(value, /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/)
const token = value => matches(value, /^[a-zA-Z0-9_-]{43}$/)
const record = value => value !== null && typeof value === 'object' && !Array.isArray(value)
const only = (obj, ...keys) => Object.keys(obj).every(k => keys.includes(k))
const credentials = p => matches(p.handle, /^[a-z0-9_]{3,24}$/) && token(p.proof)

function validPublicKey(key) {
  if (!record(key) || !only(key, 'kty', 'crv', 'x', 'y') ||
      key.kty !== 'EC' || key.crv !== 'P-256' || !token(key.x) || !token(key.y)) return false
  try {
    createPublicKey({ format: 'jwk', key })
    return true
  } catch { return false }
}

// Check the transport format without access to the owner's decryption key.
// Only the recipient can authenticate the ciphertext and validate its contents.
function validEnvelope(value, algorithm, label = false) {
  const note = algorithm === 'ECDH-ES'
  if (typeof value !== 'string' || value.length < (note ? 200 : 100) || value.length > (note && !label ? 6000 : 800) ||
      value.indexOf('.') > (note && !label ? maxHeader : 512) ||
      !/^[a-zA-Z0-9_-]+\.\.[a-zA-Z0-9_-]{16}\.[a-zA-Z0-9_-]+\.[a-zA-Z0-9_-]{22}$/.test(value)) return false
  try {
    const header = decodeProtectedHeader(value)
    if (header.enc !== 'A256GCM' || header.alg !== algorithm) return false
    if (!note) return only(header, 'alg', 'enc')
    if (!validPublicKey(header.epk)) return false
    if (label) return only(header, 'alg', 'enc', 'epk')
    return only(header, 'alg', 'enc', 'epk', 'ornament', 'sender')
      && (!('ornament' in header) || validOrnament(header.ornament))
      && (!('sender' in header) || validEnvelope(header.sender, algorithm, true))
  } catch { return false }
}

function validCreation(p) {
  if (!uuid(p.key) || typeof p.name !== 'string' || !p.name.trim() || p.name.length > 32 ||
      !p.name.isWellFormed() || /[\u0000-\u001f\u007f]/.test(p.name) ||
      !matches(p.zone, /^[a-zA-Z0-9_+./-]{1,64}$/) || typeof p.publicKey !== 'string') return false
  if ('design' in p && (!Number.isInteger(p.design) || p.design < 0 || p.design > 35)) return false
  const fields = ['key', 'publicKey', 'name', 'zone', 'design']
  if ('handle' in p) {
    if (!credentials(p) || !validEnvelope(p.wrapped, 'dir')) return false
    fields.push('handle', 'proof', 'wrapped')
  }
  const [x, y, extra] = p.publicKey.split('.')
  return only(p, ...fields) && extra === undefined && validPublicKey({ kty: 'EC', crv: 'P-256', x, y })
}

export function validRequest(body) {
  if (!record(body) || !only(body, 'operation', 'payload') || !record(body.payload)) return false
  const { operation, payload: p } = body
  if (operation === 'create') return validCreation(p)
  if (operation === 'login') return only(p, 'handle', 'proof') && credentials(p)
  if (!matches(p.code, /^[A-F0-9]{12}$/)) return false
  switch (operation) {
    case 'view':
      return only(p, 'code', 'key') && (!('key' in p) || uuid(p.key))
    case 'send':
      return only(p, 'code', 'color', 'envelope') && ['ruby', 'gold', 'ice', 'rose'].includes(p.color) &&
        validEnvelope(p.envelope, 'ECDH-ES')
    case 'read':
    case 'remove':
      return only(p, 'code', 'key', 'id') && uuid(p.key) && uuid(p.id)
    case 'delete':
      return only(p, 'code', 'key') && uuid(p.key)
    default:
      return false
  }
}

