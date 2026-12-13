import assert from 'node:assert/strict'
import { test } from 'node:test'
import { gradientStep } from 'mllib'

test('finite differences backtrack without mutating the original weights', () => {
  const weights = [3, 5]
  const loss = ([x, y]) => (x - 1) ** 2 + (y - 2) ** 2
  const result = gradientStep(weights, loss, 4)
  assert.notDeepEqual(result.weights, weights)
  assert.equal(result.loss, loss(result.weights))
  assert.deepEqual(weights, [3, 5])
})
