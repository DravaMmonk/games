import assert from 'node:assert/strict'
import { test } from 'node:test'
import { gridProbe } from './../core/grid-probe.js'

const input = { w: 2, h: 1, data: [0, 1] }
const exercise = {
  examples: [{ label: 'Bars', input }],
  run: (value) => value,
  answers: ['Right', 'Left'],
  answer: 'Right',
}

test('a probe judges both plain and localized answers', () => {
  const probe = gridProbe(exercise)
  assert.equal(probe.judge('Left'), false)
  assert.equal(probe.judge({ en: 'Right', zh: '右' }), true)
})
