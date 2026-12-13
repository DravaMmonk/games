import { test } from 'node:test'
import assert from 'node:assert/strict'
import { implementationProblems } from '../../../core/parts/dependencies.js'

test('standalone part implementations cannot expand into themselves', () => {
  const part = (dependency) => ({ inside: [{ reference: { solution: [`x = ${dependency}()`, 'out <- x'] } }] })
  assert.ok(implementationProblems({ parts: { a: part('b'), b: part('a') } }).length)
  assert.deepEqual(implementationProblems({ parts: { a: part('b'), b: part('primitive') } }), [])
})
