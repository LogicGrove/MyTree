import { test } from 'node:test'
import assert from 'node:assert/strict'
import { base64url, decodeProtectedHeader } from 'jose'
import { credentials, makeKeys, openNote, openSender, sealNote, unwrap, wrap } from '../src/vault.ts'

const code = '123456789ABC'
const color = 'gold'
const note = { author: 'Inés', message: 'Que nos veamos pronto 🎄' }

// Simulate a single corrupted byte in a stored compact JWE.
function damaged(envelope) {
  const parts = envelope.split('.')
  const ciphertext = base64url.decode(parts[3])
  ciphertext[0] ^= 1
  parts[3] = base64url.encode(ciphertext)
  return parts.join('.')
}

test('returning users recover the key and can open a previously sealed note', async () => {
  const password = crypto.randomUUID()
  const account = await credentials('  Alba_11 ', password)
  const owner = await makeKeys()
  const wrapped = await wrap(owner, account.wrappingKey)
  const envelope = await sealNote(owner.publicKey, code, color, note)

  const login = await credentials('alba_11', password)
  assert.equal(account.handle, login.handle)
  assert.equal(account.proof, login.proof)
  const recovered = await unwrap(wrapped, login.wrappingKey)
  assert.deepEqual(recovered, { key: owner.key, d: owner.d })
  assert.deepEqual(await openNote(owner.publicKey, recovered.d, code, color, envelope), note)
})

test('the login proof, another account, a wrong password and a damaged envelope cannot restore keys', async () => {
  const password = crypto.randomUUID()
  const account = await credentials('alba_11', password)
  const wrapped = await wrap(await makeKeys(), account.wrappingKey)
  await assert.rejects(unwrap(wrapped, base64url.decode(account.proof)))
  await assert.rejects(unwrap(damaged(wrapped), account.wrappingKey))
  for (const other of [await credentials('alba_12', password), await credentials('alba_11', crypto.randomUUID())]) {
    assert.notEqual(other.proof, account.proof)
    await assert.rejects(unwrap(wrapped, other.wrappingKey))
  }
})

test('notes are bound to the recipient, tree and ornament color and checked for integrity', async () => {
  const owner = await makeKeys()
  const other = await makeKeys()
  const envelope = await sealNote(owner.publicKey, code, color, note)
  const header = decodeProtectedHeader(envelope)
  assert.equal(header.alg, 'ECDH-ES')
  assert.equal(header.enc, 'A256GCM')
  assert.equal(header.epk.d, undefined)
  assert.equal(await openSender(owner.publicKey, owner.d, code, color, header.sender), note.author)
  await assert.rejects(openSender(other.publicKey, other.d, code, color, header.sender))
  await assert.rejects(openSender(owner.publicKey, owner.d, code, 'ruby', header.sender))
  await assert.rejects(openSender(owner.publicKey, owner.d, code, color, envelope))
  assert.notEqual(await sealNote(owner.publicKey, code, color, note), envelope)
  assert.deepEqual(await openNote(owner.publicKey, owner.d, code, color, envelope), note)
  await assert.rejects(openNote(other.publicKey, other.d, code, color, envelope))
  await assert.rejects(openNote(owner.publicKey, owner.d, '123456789ABD', color, envelope))
  await assert.rejects(openNote(owner.publicKey, owner.d, code, 'ruby', envelope))
  await assert.rejects(openNote(owner.publicKey, owner.d, code, color, damaged(envelope)))
})

test('public ornament codes preserve private notes and are authenticated when opened', async () => {
  const { publicKey, d } = await makeKeys()
  const legacy = await sealNote(publicKey, code, color, note)
  assert.equal('ornament' in decodeProtectedHeader(legacy), false)
  for (const ornament of [0, 26]) {
    const sealed = await sealNote(publicKey, code, color, note, ornament)
    const header = decodeProtectedHeader(sealed)
    assert.equal(header.ornament, ornament)
    assert.deepEqual(Object.keys(header).sort(), ['alg', 'enc', 'epk', 'ornament', 'sender'])
    assert.deepEqual(await openNote(publicKey, d, code, color, sealed), note)
    const parts = sealed.split('.')
    parts[0] = base64url.encode(JSON.stringify({ ...header, ornament: 1 }))
    await assert.rejects(openNote(publicKey, d, code, color, parts.join('.')))
  }
  for (const invalid of [-1, 27, 0.1, null, '1']) {
    await assert.rejects(sealNote(publicKey, code, color, note, invalid))
  }
})

test('invalid input is rejected before encryption', async () => {
  const { publicKey } = await makeKeys()
  for (const fields of [{ author: ' ' }, { author: 'x'.repeat(33) }, { message: ' ' }, { message: 'x'.repeat(601) }]) {
    await assert.rejects(sealNote(publicKey, code, color, { ...note, ...fields }))
  }
  await assert.rejects(sealNote('invalid', code, color, note))
  await assert.rejects(credentials('x', crypto.randomUUID()))
  await assert.rejects(credentials('alba_11', 'x'.repeat(11)))
  await assert.rejects(credentials('alba_11', 'x'.repeat(129)))
})

