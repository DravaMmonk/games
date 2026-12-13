import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createAssemblyHistory } from '../core/board/history.js'
import { keepLocked } from '../core/board/presets.js'

const empty = { nodes: [], out: [null] }
const placed = { nodes: [{ id: 'a', type: 'pack', slot: 0, links: ['i0'] }], out: [null] }
const wired = { ...placed, out: ['a'] }

test('postal boards preserve packaged references and count every gesture, even at the same time', () => {
  const history = createAssemblyHistory(empty, 'port:1')
  history.observe(placed, 'port:1', 10)
  history.observe(wired, 'port:1', 10)
  assert.equal(history.before, 2)
  assert.equal(history.undo(), placed)
  assert.equal(history.undo(), empty)
  assert.equal(history.undo(), undefined)
  assert.equal(history.redo(), placed)
  assert.equal(history.observe(JSON.parse(JSON.stringify(placed)), 'port:1'), false)
  assert.equal(history.redo(), wired)
  assert.deepEqual(history.undo(), placed)
  history.observe(empty, 'port:1')
  assert.equal(history.after, 0)
  assert.equal(history.redo(), undefined)
})

test('a new slot or level has no previous undo, redo, merge or measurement state', () => {
  const history = createAssemblyHistory(empty, 'port:1', 700)
  history.observe(placed, 'port:1', 10)
  history.separate()
  history.observe(wired, 'port:1', 11)
  history.undo()
  history.adjust(wired)
  history.observe(placed, 'port:2', 12)
  assert.equal(history.undo(), undefined)
  assert.equal(history.redo(), undefined)
  history.observe(wired, 'port:2', 13)
  assert.equal(history.before, 1)
  history.observe(wired, 'logic:2', 14)
  assert.equal(history.undo(), undefined)
})

test('rapid parameter changes merge without swallowing the preceding or following gestures', () => {
  const graph = (n) => ({ nodes: [{ id: 'a', params: { n } }], wires: [] })
  const history = createAssemblyHistory(empty, 'level', 700)
  history.separate()
  history.observe(graph(0), 'level', 1)
  history.observe(graph(1), 'level', 50)
  history.observe(graph(2), 'level', 500)
  history.observe(graph(3), 'level', 1300)
  history.separate()
  history.observe(empty, 'level', 1310)
  assert.deepEqual(history.undo(), graph(3))
  assert.deepEqual(history.undo(), graph(2))
  assert.deepEqual(history.undo(), graph(0))
  assert.equal(history.undo(), empty)
})

test('measuring a placement or a restored board does not consume any steps or clear redo', () => {
  const history = createAssemblyHistory(empty, 1)
  const sized = { ...placed, width: 100 }
  history.adjust(sized, placed)
  history.observe(placed, 1)
  assert.equal(history.observe(sized, 1), false)
  assert.equal(history.before, 1)
  history.observe(wired, 1)
  assert.equal(history.undo(), sized)
  const resized = { ...placed, width: 110 }
  history.adjust(resized)
  history.observe(resized, 1)
  assert.equal(history.redo(), wired)
  assert.equal(history.undo(), resized)
  assert.equal(history.undo(), empty)
})

test('normalizing a restoration keeps protected cards and wires without introducing another edit', () => {
  const graph = { nodes: [], wires: [] }
  const locked = {
    nodes: [{ id: 'a', type: 'lamp', locked: true }, { id: 'b', type: 'part' }],
    wires: [{ from: 'b', to: 'a', port: 0, locked: true }],
  }
  const history = createAssemblyHistory(graph, 'test')
  history.observe(locked, 'test')
  const restored = history.undo((next) => keepLocked(locked, next))
  assert.deepEqual(restored, locked)
  assert.equal(history.observe({ ...restored }, 'test'), false)
  assert.equal(history.before, 0)
  assert.equal(history.redo(), locked)
})

test('only the most recent 70 gestures are retained', () => {
  const history = createAssemblyHistory(empty, 0)
  for (let n = 1; n <= 90; n++) history.observe({ n }, 0)
  assert.equal(history.before, 70)
  for (let n = 89; n >= 20; n--) assert.deepEqual(history.undo(), { n })
  assert.equal(history.undo(), undefined)
})
