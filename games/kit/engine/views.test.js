// node --test (npm test) — how the kit shows values, as data (views.js): a task's rows, and a value content writes.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readShow, rowsOf, valueText } from './views.js'

const entries = [
  { of: 'a', label: 'a', shape: 'scalar', given: 1, shown: false },
  { of: 'img', label: 'img', shape: 'grid', got: null, want: null },
  { of: 'w', label: 'w', shape: 'bits', given: [0, 1] },
]

test('a task without rows shows what its domain shows by default, each shape in the game’s views or the library’s first', () => {
  assert.deepEqual(rowsOf(undefined, entries, { grid: ['pixels', 'numbers'] }).map((r) => [r.entry.of, r.views]), [['img', ['pixels', 'numbers']], ['w', ['wave']]])
  assert.deepEqual(rowsOf([{ of: 'a', label: 'A' }], entries, null).map((r) => [r.entry.label, r.views]), [['A', ['value']]])
})

test('a row offers only views that can render its value', () => {
  const row = { w: 8, h: 1, c: 1, data: Array(8).fill(0) }
  const signal = [{ of: 'out', label: 'out', shape: 'grid', got: null, want: row }]
  assert.deepEqual(rowsOf(undefined, signal, { grid: ['profile', 'plot', 'numbers'] })[0].views, ['plot', 'numbers'])
})

test('result rows offer vector views in authored order when their dimensions fit', () => {
  const views = ['carried', 'chain', 'plane']
  for (const [w, h, expected] of [[1, 2, ['plane']], [2, 2, views], [3, 2, ['chain', 'plane']], [1, 3, []]]) {
    const got = { w, h, c: 1, data: Array(w * h).fill(0) }
    const row = rowsOf(undefined, [{ of: 'out', shape: 'grid', got }], { grid: views })[0]
    assert.deepEqual(row.views, expected)
  }
})

test('a value content writes is read for drawing', () => {
  assert.deepEqual(readShow({ shape: 'grid', value: [[1, 2], [3, 4]] }).value, { w: 2, h: 2, c: 1, data: [1, 2, 3, 4] })
  assert.deepEqual(readShow({ shape: 'grid', value: [[[1, 0, 0]]] }).value, { w: 1, h: 1, c: 3, data: [1, 0, 0] })
  assert.deepEqual(readShow({ shape: 'bits', value: '01.' }).value, [0, 1, null])
})

test('a value in words: none, yes or no, a number without its float noise', () => {
  assert.equal(valueText(null), '—')
  assert.deepEqual(valueText(true), { zh: '是', en: 'yes' })
  assert.equal(valueText(0.1 + 0.2), '0.3')
})
