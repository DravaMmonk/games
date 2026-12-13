import test from 'node:test'
import assert from 'node:assert/strict'
import { starterProject } from './starter.js'
import { decodeFile, encodeProject, insertLevel } from './project.js'

const template = () => ({
  game: {
    title: { zh: '原作', en: 'Original' },
    author: 'Pat',
    chapters: ['@game/b', '@game/a'],
    volumes: [{ from: '@game/b' }, { from: '@game/a' }],
  },
  chapters: {
    '@game/a': { levels: ['p/a'] },
    '@game/b': { levels: ['p/c', 'p/b'], rows: [['p/c'], [null, 'p/b']] },
  },
  levels: ['p/a', 'p/b', 'p/c'].map((id) => ({ id, title: { zh: id }, tasks: [{ id, play: 'sample/guess' }] })),
})

test('a starter uses the first scheduled puzzle, keeps library definitions and detaches edits from the original', () => {
  const source = template()
  const before = JSON.stringify(source)
  const { project, id } = starterProject(source)
  assert.equal(id, 'p/c')
  assert.deepEqual(project.game.chapters, ['@game/b'])
  assert.equal(project.game.volumes, undefined)
  assert.deepEqual(project.chapters, { '@game/b': { levels: [id], rows: [[id]] } })
  assert.notEqual(project.game.title.zh, source.game.title.zh)
  assert.match(project.game.description.zh, /原作.*Pat/)
  assert.equal(project.game.author, '')
  assert.deepEqual(project.levels, source.levels)
  project.levels[2].title.zh = '自行编写'
  assert.equal(JSON.stringify(source), before)
  const copy = insertLevel(project, project.levels[2], id)
  assert.deepEqual(copy.project.chapters['@game/b'].levels, [id, copy.id])
  assert.deepEqual(decodeFile('game', encodeProject('game', copy.project)).project, copy.project)
})

test('a broken first chapter cannot silently open an unrelated library level', () => {
  const source = template()
  source.chapters['@game/b'].levels = ['p/missing']
  assert.throws(() => starterProject(source), /起始关卡/)
})
