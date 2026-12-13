import { test } from 'node:test'
import assert from 'node:assert/strict'
import { courseIndex, progressOf } from './course-index.js'

const game = {
  chapters: ['start', 'blank', 'power', 'logic'].map((id) => ({ id })),
  levels: [
    { chapter: 'start', id: '1' },
    { chapter: 'power', id: '2' },
    { chapter: 'power', id: '2b', optional: true },
    { chapter: 'logic', id: '3' },
  ],
  volumes: [
    { start: 0, end: 1 },
    { start: 1, end: 2 },
    { start: 2, end: 4 },
  ],
  isOpen: (level, solved, all) => all || level.id === '1' || solved.has(level.id),
}

test('course picker and side drawer share the same nonempty chapters and original ordinals', () => {
  const groups = courseIndex(game)
  assert.deepEqual(
    groups.map((g) => g.at),
    [0, 2],
  )
  assert.deepEqual(
    groups[1].rows.map((row) => row.k),
    [2, 3],
  )
  assert.deepEqual(
    groups[1].levels.map((level) => level.id),
    ['2', '2b', '3'],
  )
  assert.deepEqual(courseIndex({ ...game, levels: [] })[0].levels, [])
})
test('browsing a locked chapter keeps its lock and optional levels do not block progress', () => {
  const chapter = courseIndex(game)[1].rows[0].levels
  assert.equal(progressOf(chapter, game, new Set(), false).locked, true)
  assert.equal(progressOf(chapter, game, new Set(), true).locked, false)
  assert.deepEqual(progressOf(chapter, game, new Set(['2']), false), { locked: false, total: 2, done: 1, passed: true })
})
