import test from 'node:test'
import assert from 'node:assert/strict'
import { addChapter, removeChapter, transferLevel } from './chapters.js'
import { decodeFile, encodeProject } from './project.js'
import { starterProject } from './starter.js'

function template() {
  const title = { zh: '测试课', en: 'Course' }
  return {
    game: {
      title,
      chapters: ['@demo/a', '@demo/b', '@demo/c'],
      volumes: [
        { title, from: '@demo/a' },
        { title, from: '@demo/b' },
      ],
    },
    chapters: {
      '@demo/a': {
        number: 0,
        machine: 'demo/m',
        chapter: { title },
        levels: ['p/z', 'p/a', 'p/b'],
        rows: [['p/z', null, 'p/a'], ['p/b']],
      },
      '@demo/b': { number: 1, chapter: { title }, levels: ['p/c'], rows: [['p/c']] },
      '@demo/c': { number: 7, chapter: { title }, levels: ['p/d'] },
    },
    levels: ['p/a', 'p/b', 'p/c', 'p/d', 'p/z', 'p/library'].map((id) => ({
      id,
      title,
      tasks: [{ id, play: 'demo/run' }],
    })),
  }
}

test('insert a populated chapter before a series boundary without moving its anchor or changing the old map', () => {
  const project = template()
  const before = JSON.stringify(project)
  const { project: next, chapter, id } = addChapter(project, 'p/a')
  assert.deepEqual(next.game.chapters, ['@demo/a', chapter, '@demo/b', '@demo/c'])
  assert.deepEqual(next.game.volumes, project.game.volumes)
  assert.deepEqual(
    next.game.chapters.map((k) => next.chapters[k].number),
    [0, 1, 2, 7],
  )
  assert.deepEqual(next.chapters['@demo/a'], project.chapters['@demo/a'])
  assert.deepEqual(next.chapters[chapter].levels, [id])
  assert.deepEqual(next.chapters[chapter].rows, [[id]])
  assert.equal(next.chapters[chapter].machine, 'demo/m')
  assert.notEqual(id, 'p/a')
  const copied = next.levels.find((l) => l.id === id)
  assert.equal(copied.tasks[0].id, id)
  assert.equal(copied.tasks[0].play, 'demo/run')
  assert.deepEqual(decodeFile('demo', encodeProject('demo', next)).project, next)
  assert.equal(JSON.stringify(project), before)
})

test('repeated chapter creation from a starter keeps chapter and task ids distinct', () => {
  const source = starterProject(template())
  const first = addChapter(source.project, source.id)
  const second = addChapter(first.project, source.id)
  assert.notEqual(first.id, second.id)
  assert.notEqual(first.chapter, second.chapter)
  assert.deepEqual(second.project.game.chapters, ['@demo/a', second.chapter, first.chapter])
  assert.ok(encodeProject('demo', second.project))
})

test('moving across chapters preserves task identities, existing row geometry and empty-column placeholders', () => {
  const project = template()
  const moved = transferLevel(project, 'p/z', '@demo/b')
  assert.equal(moved.levels, project.levels)
  assert.deepEqual(moved.chapters['@demo/a'].rows, [[null, null, 'p/a'], ['p/b']])
  assert.deepEqual(moved.chapters['@demo/b'].rows, [['p/c'], ['p/z']])
  assert.deepEqual(moved.chapters['@demo/b'].levels, ['p/c', 'p/z'])
  assert.equal(moved.game, project.game)
  const automatic = transferLevel(moved, 'p/b', '@demo/c')
  assert.deepEqual(automatic.chapters['@demo/a'].rows, [[null, null, 'p/a']])
  assert.equal(automatic.chapters['@demo/c'].rows, undefined)
  assert.ok(encodeProject('demo', automatic))
})

test('a move must leave at least one level, and cannot silently schedule library items', () => {
  const project = template()
  assert.equal(transferLevel(project, 'p/a', '@demo/a'), project)
  assert.throws(() => transferLevel(project, 'p/c', '@demo/a'), /至少保留/)
  assert.throws(() => transferLevel(project, 'p/a', '@demo/x'), /已有/)
  assert.throws(() => transferLevel(project, 'p/library', '@demo/a'), /地图/)
  assert.throws(() => addChapter(project, 'p/library'), /地图/)
})

test('removing a chapter retains its templates and moves the series start to its next surviving chapter', () => {
  const project = template()
  const before = JSON.stringify(project)
  const next = removeChapter(project, '@demo/b')
  assert.equal(next.levels, project.levels)
  assert.deepEqual(next.game.chapters, ['@demo/a', '@demo/c'])
  assert.deepEqual(Object.keys(next.chapters), next.game.chapters)
  assert.equal(next.chapters['@demo/c'], project.chapters['@demo/c'])
  assert.deepEqual(next.game.volumes.map(v => v.from), ['@demo/a', '@demo/c'])
  assert.deepEqual(decodeFile('demo', encodeProject('demo', next)).project, next)
  assert.equal(JSON.stringify(project), before)
})

test('dropping a complete series keeps the next series intact and omits the single-series field', () => {
  const project = template()
  project.game.volumes.push({ from: '@demo/c', title: { zh: '末卷', en: 'Last' } })
  const first = removeChapter(project, '@demo/a')
  assert.deepEqual(first.game.volumes, project.game.volumes.slice(1))
  const middle = removeChapter(project, '@demo/b')
  assert.deepEqual(middle.game.volumes, [project.game.volumes[0], project.game.volumes[2]])
  const last = removeChapter(middle, '@demo/c')
  assert.equal(Object.hasOwn(last.game, 'volumes'), false)
  assert.throws(() => removeChapter(last, '@demo/a'), /至少保留/)
  assert.throws(() => removeChapter(last, '@demo/b'), /已有/)
})

test('a non-boundary removal keeps other anchors, and a course without volumes stays ungrouped', () => {
  const next = removeChapter(template(), '@demo/c')
  assert.deepEqual(next.game.volumes, template().game.volumes)
  delete next.game.volumes
  const last = removeChapter(next, '@demo/a')
  assert.deepEqual(last.game.chapters, ['@demo/b'])
  assert.equal(Object.hasOwn(last.game, 'volumes'), false)
})
