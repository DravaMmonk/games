import { test } from 'node:test'
import assert from 'node:assert/strict'
import { stackOf, stacked } from '../core/build.js'

test('a right side reads as S blocks on one of its row’s bases, and back', () => {
  const bases = ['x', 'twice(x)', 'twice(s(x))']
  assert.deepEqual(stackOf('s(s(twice(x)))', bases), { base: 'twice(x)', ups: 2 })
  // A base that itself starts with S is a base, not a block on x.
  assert.deepEqual(stackOf('twice(s(x))', bases), { base: 'twice(s(x))', ups: 0 })
  assert.equal(stackOf('s(zero)', bases), null)
  assert.equal(stacked({ base: 'x', ups: 1 }), 's(x)')
  assert.equal(stacked(null), null)
})
