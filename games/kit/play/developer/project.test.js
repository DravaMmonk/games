import test from 'node:test'
import assert from 'node:assert/strict'
import {
  copyTask,
  decodeFile,
  encodeLevel,
  encodeProject,
  insertLevel,
  moveLevel,
  removeLevel,
  MAX_FILE_BYTES,
} from './project.js'

const gameId = 'sample'
const title = { zh: '测试站', en: 'Test stand' }
const level = (id) => ({ id, title, tasks: [{ id, play: 'sim/test', tests: [{ values: [1, 0] }] }] })
const course = () => ({
  game: { title, chapters: ['@sample/one', '@sample/two'] },
  chapters: {
    '@sample/one': { levels: ['p/z', 'p/b'], rows: [['p/z'], [null, 'p/b']] },
    '@sample/two': { levels: ['p/c'] },
  },
  // Runtime storage is alphabetic. Teaching order belongs to the chapter.
  levels: ['p/b', 'p/c', 'p/library', 'p/z'].map(level),
})
test('a project, level and standalone level JSON round trip with all translations and tests', () => {
  const project = course()
  assert.deepEqual(decodeFile(gameId, encodeProject(gameId, project)), { type: 'project', project })
  const item = project.levels[0]
  assert.deepEqual(decodeFile(gameId, encodeLevel(gameId, item)), { type: 'level', level: item })
  assert.deepEqual(decodeFile(gameId, '\uFEFF' + JSON.stringify(item)).level, item)
})

test('the host game is checked before a file is offered for import', () => {
  const text = encodeLevel(gameId, level('p/b'))
  assert.throws(() => decodeFile('other', text), /其他游戏/)
  const packet = JSON.parse(text)
  assert.throws(() => decodeFile(gameId, JSON.stringify({ ...packet, version: 42 })), /版本/)
  assert.throws(() => decodeFile(gameId, JSON.stringify({ ...packet, type: 'plugin' })), /类型/)
})

test('rejects malformed, oversized, deeply nested or unsafe input without leaking it into the runtime', () => {
  const item = level('p/c')
  assert.throws(() => decodeFile(gameId, ''), /文件为空/)
  assert.throws(() => decodeFile(gameId, '{'), /JSON/)
  assert.throws(() => decodeFile(gameId, '大'.repeat(Math.ceil(MAX_FILE_BYTES / 3))), /太大/)
  assert.throws(() => decodeFile(gameId, '{"n":1e999}'), /数值/)
  assert.throws(() => decodeFile(gameId, '['.repeat(66) + '1' + ']'.repeat(66)), /嵌套/)
  for (const key of ['__proto__', 'constructor', 'prototype']) {
    const file = JSON.stringify({ ...item, data: [{ [key]: { polluted: 1 } }] })
    assert.throws(() => decodeFile(gameId, file), /不安全/)
  }
  assert.equal(Object.prototype.polluted, undefined)
})

test('catch duplicate IDs, misplaced levels and broken chapter maps before mounting a course', () => {
  const broken = course()
  broken.levels[1].tasks[0].id = 'p/z'
  assert.throws(() => encodeProject(gameId, broken), /任务编号/)
  const dangling = course()
  dangling.chapters['@sample/two'].levels.push('p/absent')
  assert.throws(() => encodeProject(gameId, dangling), /不存在/)
  const repeated = course()
  repeated.chapters['@sample/one'].rows.push(['p/z'])
  assert.throws(() => encodeProject(gameId, repeated), /地图/)
  assert.throws(() => encodeLevel(gameId, { id: 'a', title, tasks: [] }), /任务/)
})

test('copies receive new IDs for every task, repair references and keep existing published parts unique', () => {
  const project = course()
  const source = project.levels.at(-1)
  source.tasks[0].publishes = [{ part: 'p/z', variant: 'main' }]
  source.tasks.push({ id: 'p/z-2', play: 'p/z', translationFrom: 'p/z', ruleFrom: 'p/z' })
  const before = JSON.stringify(project)
  const { project: next, id } = insertLevel(project, source, 'p/z')
  assert.equal(id, 'p/z-3')
  assert.deepEqual(next.chapters['@sample/one'].levels, ['p/z', id, 'p/b'])
  assert.deepEqual(next.chapters['@sample/one'].rows, [['p/z'], [id], [null, 'p/b']])
  const added = next.levels.find((l) => l.id === id)
  assert.equal(added.tasks[0].id, id)
  assert.equal(added.tasks[0].publishes, undefined)
  assert.deepEqual(added.tasks[1], { id: id + '-2', play: 'p/z', translationFrom: id, ruleFrom: id })
  assert.notEqual(added.tasks[0].tests, source.tasks[0].tests)
  assert.equal(JSON.stringify(project), before)
  assert.deepEqual(removeLevel(next, id), project)
})

test('chapter movement respects map order, placeholders, boundaries, and unplaced library records', () => {
  const project = course()
  const { project: next, id } = insertLevel(project, level('more'), 'p/z')
  assert.equal(id, 'p/more')
  const moved = moveLevel(next, id, 1)
  assert.deepEqual(moved.chapters['@sample/one'].levels, ['p/z', 'p/b', id])
  assert.deepEqual(moved.chapters['@sample/one'].rows, [['p/z'], ['p/b'], [null, id]])
  assert.equal(moveLevel(moved, id, 1), moved)
  assert.throws(() => removeLevel(next, 'p/c'), /至少保留/)
  assert.throws(() => moveLevel(next, 'p/library', -1), /地图/)
  assert.ok(encodeProject(gameId, moved))
})

test('unlisting a built-in level keeps its definition for glossary references', () => {
  const project = course()
  const next = removeLevel(project, 'p/z', { keepLibrary: true })
  assert.deepEqual(next.levels, project.levels)
  assert.deepEqual(next.chapters['@sample/one'].levels, ['p/b'])
  assert.deepEqual(next.chapters['@sample/one'].rows, [[null, 'p/b']])
  assert.deepEqual(decodeFile(gameId, encodeProject(gameId, next)).project, next)
})

test('only a single level unlocks each view, retaining new unlocks during import', () => {
  const project = course()
  const source = project.levels[0]
  source.opensViews = ['p/chart']
  const duplicate = insertLevel(project, source, source.id)
  assert.equal(duplicate.project.levels.find((item) => item.id === duplicate.id).opensViews, undefined)
  assert.deepEqual(source.opensViews, ['p/chart'])
  const imported = insertLevel(project, { ...source, opensViews: ['p/chart', 'p/grid'] }, source.id)
  assert.deepEqual(imported.project.levels.find((item) => item.id === imported.id).opensViews, ['p/grid'])
  assert.deepEqual(decodeFile(gameId, encodeProject(gameId, imported.project)).project, imported.project)
})

test('copied tasks do not republish awards or shadow later symbolic declarations', () => {
  const original = {
    id: 'p/plus',
    kind: 'demo/define',
    fn: 'plus',
    solution: ['plus(x, y)'],
    words: ['p/plus'],
    publishes: [{ part: 'p/plus', variant: 'base' }],
    awards: ['p/advanced'],
    opensViews: ['p/detail'],
  }
  const item = copyTask(original, 'p/plus-3')
  assert.deepEqual(item, {
    id: 'p/plus-3',
    kind: 'demo/define',
    fn: 'plusCopy3',
    solution: ['plusCopy3(x, y)'],
    words: ['p/plus'],
  })
  assert.equal(original.fn, 'plus')
  assert.deepEqual(original.awards, ['p/advanced'])
  const project = course()
  const source = project.levels[0]
  source.tasks = [original, { id: 'p/demo', play: 'p/show', defs: ['plus'], tests: [{ term: 'plus(a,b)' }] }]
  const { project: next, id } = insertLevel(project, source, source.id)
  const copy = next.levels.find((item) => item.id === id)
  assert.equal(copy.tasks[0].fn, 'plusCopy')
  assert.deepEqual(copy.tasks[1].defs, ['plusCopy'])
  assert.equal(copy.tasks[1].tests[0].term, 'plusCopy(a,b)')
  assert.deepEqual(copy.requires, [source.id])
  assert.equal(copy.tasks[0].awards, undefined)
})

test('duplicates using ambiguous published parts inherit a valid prerequisite path', () => {
  const project = course()
  project.levels[0].tasks[0].publishes = [{ part: 'p/gate', variant: 'first' }]
  project.levels[1].tasks[0].publishes = [{ part: 'p/gate', variant: 'next' }]
  const source = project.levels.at(-1)
  source.tasks[0].solution = ['g = p/gate(input)']
  const { project: next, id } = insertLevel(project, source, source.id)
  assert.deepEqual(next.levels.find((row) => row.id === id).requires, [source.id])
})
