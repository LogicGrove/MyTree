import test from 'node:test'
import assert from 'node:assert/strict'
import { makeBauble } from '../src/baubles.ts'

test('shape, relief and finish are chosen independently of message order', () => {
  const mesh = (n, index = 0) => makeBauble('ruby', index, n).children
  const [round, flake] = mesh(0)
  const [oval] = mesh(1)
  const [drop] = mesh(2)
  const radius = part => Math.max(...part.geometry.getAttribute('position').array.filter((_, i) => i % 3 === 0))
  assert.ok(radius(oval) < radius(round))
  assert.ok(radius(drop) > radius(oval))
  assert.ok(radius(drop) < radius(round))
  assert.notEqual(flake.geometry.getAttribute('position').count, mesh(3)[1].geometry.getAttribute('position').count)
  assert.ok(round.material.roughness < mesh(9)[0].material.roughness)
  assert.ok(mesh(9)[0].material.roughness < mesh(18)[0].material.roughness)
  for (let n = 0; n < 27; n++) {
    const [shell, metal] = mesh(n)
    assert.equal(shell.geometry, mesh(n, 2)[0].geometry)
    assert.equal(metal.geometry, mesh(n % 9)[1].geometry)
    for (const part of [shell, metal]) {
      assert.ok(part.geometry.getAttribute('normal').array.every(Number.isFinite))
    }
  }
  for (let i=0; i<3; i++) {
    assert.equal(mesh(undefined, i)[1].geometry, mesh(3*i)[1].geometry)
  }
})

test('fallback and editor render the complete palette with self-contained paint references', async () => {
  const { ornamentArt } = await import('../src/ornaments.ts')
  const designs = new Set()
  for (const color of ['ruby', 'gold', 'ice', 'rose']) {
    for (let n=0; n<27; n++) {
      const art = ornamentArt(color, n, 'preview')
      const ids = [...art.matchAll(/id="([^"]+)"/g)].map(m=>m[1])
      assert.ok(ids.length > 0)
      for (const id of ids) assert.ok(id.includes('preview'))
      for (const [, ref] of art.matchAll(/url\(#([^)]+)\)/g)) assert.ok(ids.includes(ref))
      assert.doesNotMatch(art, /undefined|NaN|<script/)
      designs.add(art)
    }
  }
  assert.equal(designs.size, 108)
})
