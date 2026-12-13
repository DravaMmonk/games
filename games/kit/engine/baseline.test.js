import { test } from 'node:test'
import assert from 'node:assert/strict'
import { baselineValue, differences, packBaseline, unpackBaseline } from './baseline-value.js'

test('stable serialization keeps nonfinite values, sets, maps and ordered trace steps', () => {
  const a = baselineValue({ z: new Set(['b', 'a']), m: new Map([['b', undefined], ['a', NaN]]), trace: [2, 1], data: new Float32Array([0.5]), zero: -0 })
  const b = baselineValue({ zero: -0, data: new Float32Array([0.5]), trace: [2, 1], m: new Map([['a', NaN], ['b', undefined]]), z: new Set(['a', 'b']) })
  assert.equal(JSON.stringify(a), JSON.stringify(b))
  assert.deepEqual(a.m.$map[0][1], { $number: 'NaN' })
  assert.deepEqual(a.trace, [2, 1])
  assert.deepEqual(differences(a, b), [])
  assert.equal(differences(a, { ...b, trace: [1, 2] }).length, 2)
  const cyclic = {}; cyclic.self = cyclic
  assert.throws(() => baselineValue(cyclic), /cyclic/)
})

test('disk encoding retains shared terms and comparison ignores object sharing', () => {
  const term = { op: 'atom', name: 'A' }
  const shared = { steps: [{ term }, { term }] }
  const encoded = JSON.parse(JSON.stringify(packBaseline(shared)))
  const restored = unpackBaseline(encoded)
  assert.equal(restored.steps[0].term, restored.steps[1].term)
  assert.deepEqual(differences(restored, JSON.parse(JSON.stringify(shared))), [])
  assert.deepEqual(differences(baselineValue(restored), baselineValue(shared)), [])
  assert.deepEqual(packBaseline(restored), encoded)
})
