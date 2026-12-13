import test from 'node:test'
import assert from 'node:assert/strict'
import { tableChapters, tablePartFilters } from '../core/chapters.js'
import { robotOf } from '../core/model/robots.js'

const eras = [
  { id: '@game/paper', machine: null, chapter: { title: 'Paper' }, levels: [{ id: 'a' }] },
  { id: '@game/shore', machine: 'game/scout', chapter: { title: 'Shore' }, levels: [{ id: 'b' }] },
  { id: '@game/bay', machine: 'game/scout', chapter: { title: 'Bay' }, levels: [{ id: 'c' }] },
]
const table = {
  LEVELS: [{ id: 'a', unlock: 'early' }, { id: 'b', unlock: 'first' }, { id: 'c', unlock: 'second' }],
  LABELS: new Map([['b', '1-1'], ['c', '2-1']]),
}
const primitives = [{ key: 'common', at: ['a'] }, { key: 'later', at: ['c'] }]

test('authored map titles take precedence even when chapters share equipment', () => {
  const chapters = tableChapters(eras)
  assert.deepEqual(chapters.map(ch => [ch.name, ch.era, ch.levels]), [
    ['Paper', '@game/paper', ['a']], ['Shore', '@game/shore', ['b']], ['Bay', '@game/bay', ['c']],
  ])
  const fallback = tableChapters([{ ...eras[1], chapter: {} }])[0]
  assert.equal(fallback.name, robotOf('game/scout').name)
})

test('a shared robot keeps separate unlock gates, names and cumulative parts per chapter', () => {
  const filters = tablePartFilters(eras, table, primitives)
  const [first, next] = filters({ solved: ['b'] })
  assert.notEqual(first.key, next.key)
  assert.equal(first.icon, next.icon)
  assert.match(String(first.name), /Shore/)
  assert.match(String(next.name), /Bay/)
  assert.equal(first.lock, null)
  assert.equal(next.lock, '2-1')
  assert.deepEqual(first.keys, new Set(['early', 'first', 'common']))
  assert.deepEqual(next.keys, new Set(['early', 'first', 'second', 'common', 'later']))
  assert.deepEqual(filters({ all: true }).map(f => f.lock), [null, null])
  const swapped = tablePartFilters([eras[0], eras[2], eras[1]], table, primitives)({ all: true })
  assert.deepEqual(swapped.map(f => f.key), [next.key, first.key])
})

test('the original one-robot course keeps its existing saved filter key and robot label', () => {
  const filters = tablePartFilters(eras.slice(0, 2), table, primitives)
  const [item] = filters({ solved: [] })
  assert.equal(item.key, 'game/scout')
  assert.equal(item.name, robotOf('game/scout').name)
  assert.equal(item.lock, '1-1')
})
