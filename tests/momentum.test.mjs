import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Momentum } from '../src/momentum.ts'

globalThis.document = { hidden: false, querySelector: () => null }
let reduced = false
globalThis.matchMedia = () => ({ matches: reduced })

function flick(dx, idle = 0) {
  const spin = new Momentum()
  spin.start({ timeStamp: 0, clientX: 100 })
  spin.sample({ timeStamp: 50, clientX: 100 + dx }, 400)
  spin.release({ timeStamp: 50 + idle })
  return spin
}

test('a fast release decelerates in the direction of the drag on different displays', () => {
  function distance(dx, hz) {
    const spin = flick(dx)
    const start = performance.now()
    let last = Infinity, total = 0
    assert.ok(spin.active)
    for (let i=1; i<=hz*3 && spin.active; i++) {
      const delta = spin.step(start + i * 1000 / hz)
      assert.ok(Math.abs(delta) < last)
      last = Math.abs(delta)
      total += delta
    }
    assert.ok(!spin.active)
    return total
  }
  const fast = distance(80, 60)
  assert.ok(fast < distance(25, 60))
  assert.ok(Math.abs(fast + distance(-80, 120)) < .02)
  assert.ok(Math.abs(fast - distance(80, 30)) < .02)
})

test('slow drags, pauses, a new press and reduced motion stop the tree', () => {
  assert.ok(!flick(5).active)
  assert.ok(!flick(80, 120).active)
  const spin = flick(80)
  spin.start({ timeStamp: 90, clientX: 210 })
  assert.equal(spin.step(performance.now()+16), 0)
  reduced = true
  assert.ok(!flick(80).active)
  reduced = false
})
