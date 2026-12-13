// View contracts over the public entries share one Vite server and circuit's transformed modules.
import test, { after } from 'node:test'
import assert from 'node:assert/strict'
import { rmSync } from 'node:fs'
import { createElement } from 'react'
import { renderToString } from 'react-dom/server'
import { createPluginKernel, registerPlugins } from '../games/kit/engine/plugins.js'
import { evaluatePlay } from '../games/kit/engine/plugin-runtime.js'
import { loadModule as loadWorkspaceModule, closeGames } from '../games/kit/engine/games.mjs'
import { testProject } from '../games/kit/engine/test-fixture.js'
import { register as registerTable } from '../packages/table/core/index.js'
import { register as registerText } from '../packages/text/core/index.js'
import { content, task } from '../packages/tick/test/contract-fixture.js'

const { root } = testProject('platform-views-')
const loadModule = file => loadWorkspaceModule(file, root)
after(async () => {
  try {
    await closeGames()
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('a single-level preview retains titles for references outside the played level', async () => {
  const load = path => loadModule(new URL(path, import.meta.url).pathname)
  const { configureGame } = await load('../games/kit/app/compose-game.js')
  const { packageLevel } = await load('../games/kit/engine/package-play.js')
  const title = { zh: '另一关', en: 'Another level' }
  const levels = [{ id: 'sample/played', title: 'Played' }, { id: 'sample/other', title }]
  const content = structuredClone(packageLevel({ id: 'sample', packageTarget: true, levels }, levels[0].id))
  const byId = { [levels[0].id]: levels[0] }
  const game = configureGame({ byId }, content, createPluginKernel())
  assert.deepEqual(game.libraryLevelTitles.get(levels[1].id), title)
  assert.deepEqual(Object.keys(game.byId), [levels[0].id])
})

test('standalone part references use authored names outside the earned parts catalog', async () => {
  const entry = new URL('../packages/circuit/view/shell.jsx', import.meta.url).pathname
  const { useCircuitShell } = await loadModule(entry)
  function Probe({ all }) {
    const game = { id: 'sample', levels: [], partDefs: { parts: { 'sample/apply': { name: 'Apply' } } } }
    const shell = useCircuitShell({ game, progress: { all } })
    assert.equal(shell.reference('part', 'part:sample/apply').title, 'Apply')
    assert.equal(shell.reference('part', 'part:sample/apply').open, all)
    assert.equal(shell.reference('part', 'part:sample/missing'), undefined)
    const fromDetail = shell.reference('part-detail', 'sample/apply', { name: 'Board label' })
    assert.equal(fromDetail.open, true)
    assert.equal(fromDetail.start.entry.name, 'Apply')
    const generated = shell.reference('part-detail', 'sample/generated', { name: 'Generated card' })
    assert.equal(generated.start.entry.part, 'sample/generated')
    assert.equal(generated.start.entry.name, 'Generated card')
    return null
  }
  for (const all of [true, false]) renderToString(createElement(Probe, { all }))
})

async function registeredBoardPreview(packages, level, data = {}) {
  const [task] = level.tasks
  const entries = await Promise.all(packages.map(async id => ({
    id,
    core: await loadModule(new URL(`../packages/${id}/core/index.js`, import.meta.url).pathname),
    view: await loadModule(new URL(`../packages/${id}/view/index.jsx`, import.meta.url).pathname),
  })))
  const kernel = await registerPlugins(entries, { tasks: [task], view: true })
  const content = {
    id: 'sample', title: 'Sample', standalone: { level: level.id }, eras: [], trays: {},
    partDefs: { parts: {} }, glossary: { groups: [], entries: [] },
    levels: [{ title: 'Sample board', intro: [], ...level }], ...data,
  }
  const context = { content, task, kernel }
  const { preview } = kernel.tables.playView.get(task.play)
  const work = kernel.tables.play.get(task.play).initial(context)
  return { html: renderToString(createElement(preview, { context, work, onChange() {} })), context, kernel }
}

test('the circuit view registers the stage editor and renders the selected stage', async () => {
  const entry = new URL('../packages/circuit/view/index.jsx', import.meta.url).pathname
  const views = await Promise.all(Array.from({ length: 4 }, () => loadModule(entry)))
  const [view] = views
  for (const loaded of views.slice(1)) assert.equal(loaded.register, view.register)
  const core = await loadModule(new URL('../packages/circuit/core/index.js', import.meta.url).pathname)
  const kernel = createPluginKernel()
  core.register(kernel.forPackage('circuit', 'core'))
  view.register(kernel.forPackage('circuit', 'view'))
  kernel.pair([{ play: 'circuit/board' }], true)
  const { installStudioPlugins, editorSlot } = await loadModule(new URL('../games/kit/studio/editors.js', import.meta.url).pathname)
  installStudioPlugins(kernel)
  try {
    assert.equal(editorSlot({ layerOrder: ['progress', 'sample'], objectKinds: { 'circuit/part': {} } }, 'circuit/part', 'stageChain'), undefined, 'without the circuit layer there is no stage chain')
    const content = { layerOrder: ['progress', 'circuit', 'sample'], objectKinds: { 'circuit/part': {} } }
    const StageChain = editorSlot(content, 'circuit/part', 'stageChain')
    const html = renderToString(createElement(StageChain, {
      part: 'sample/lift', namespace: 'sample', stage: 'sample/lift-free',
      raw: { stages: [{ id: 'lift-free', desc: 'Lift freely' }] },
    }))
    assert.ok(html)
  } finally {
    installStudioPlugins(null)
  }
})

test('a stage edited on the part page writes into that stage, starting from what it inherits', async () => {
  const { onPartPage, previewPartFace } = await loadModule(new URL('../packages/circuit/view/studio/part-page.js', import.meta.url).pathname)
  const raw = { name: 'Apply', rules: [{ set: { a: '1' } }], views: { card: [{ show: 'value' }] }, stages: [{ id: 'mp-bot', desc: 'Later' }, { id: 'mp-more' }] }
  const content = { partDefs: { parts: { 'qed/mp': raw } } }
  const page = (m) => {
    const edits = [], picks = []
    onPartPage({ part: 'qed/mp', ...m }, { content, ops: [], shown: { ops: [] }, edit: (op) => edits.push(op), pickField: (...args) => picks.push(args), vocabulary: null, playOrder: [] })
    return { edits, picks }
  }
  assert.deepEqual(page({ type: 'pick', stage: 'qed/mp-bot', path: ['desc'] }).picks, [[['parts', 'qed/mp', 'stages', 0, 'desc'], true]])
  assert.deepEqual(page({ type: 'pick', path: ['desc'] }).picks, [[['parts', 'qed/mp', 'desc'], true]], 'the part itself as before')
  const face = page({ type: 'add', stage: 'qed/mp-more', path: ['views', 'card'] })
  assert.deepEqual(face.edits, [{ op: 'parts.set', path: ['parts', 'qed/mp', 'stages', 1, 'views'], value: { card: [{ show: 'value' }] } }],
    'a stage with no views gets them, its first face the one it inherits')
  assert.deepEqual(face.picks[0][0], ['parts', 'qed/mp', 'stages', 1, 'views', 'card'])
  assert.deepEqual(page({ type: 'pick', stage: 'qed/missing', path: ['desc'] }), { edits: [], picks: [] }, 'a stage the part lacks edits nothing')
  const drafted = previewPartFace(content, ['parts', 'qed/mp', 'stages', 0, 'views', 'card'], [{ show: 'value' }])
  assert.deepEqual(drafted.partDefs.parts['qed/mp'].stages[0].views, { card: [{ show: 'value' }] })
  assert.deepEqual(drafted.partDefs.parts['qed/mp'].views, raw.views, 'the part keeps its own faces')
})

test('tick core and view compose with circuit through public entries', async () => {
  const core = await loadModule(new URL('../packages/tick/core/index.js', import.meta.url).pathname)
  const view = await loadModule(new URL('../packages/tick/view/index.jsx', import.meta.url).pathname)
  const other = await loadModule(new URL('../packages/circuit/core/index.js', import.meta.url).pathname)
  const otherView = await loadModule(new URL('../packages/circuit/view/index.jsx', import.meta.url).pathname)
  const kernel = createPluginKernel()
  other.register(kernel.forPackage('circuit', 'core'))
  otherView.register(kernel.forPackage('circuit', 'view'))
  core.register(kernel.forPackage('tick', 'core'))
  view.register(kernel.forPackage('tick', 'view'))
  kernel.pair([task], true)
  const { preview } = kernel.tables.playView.get('tick/board')
  const game = view.default(content)
  const context = { content, task }
  globalThis.getComputedStyle ??= () => ({ getPropertyValue: () => '16' })
  const html = renderToString(createElement(preview, { context, task, work: core.busPlay.initial(context), onChange: () => {} }))
  assert.ok(html)
  assert.deepEqual(game.levels.map(level => level.id), [content.levels[0].id])
})

test('a registered image graph renders through the shared circuit view', async () => {
  const imageTask = {
    id: 'sample/copy', play: 'image/graph', brief: 'Connect the image.', scene: 'image/filter', setup: { target: 'image/same' },
    tests: [{ label: 'Square', in: 'image/square' }], solution: ['out <- in'],
  }
  const image = await registeredBoardPreview(['circuit', 'image'], { id: imageTask.id, tasks: [imageTask] }, { registries: { 'image/power': {} } })
  assert.ok(image.html)
})

test('a registered proof board renders and evaluates prepared work', async () => {
  const proofTask = {
    id: 'sample/proof', play: 'logic/proof', kind: 'logic/proof', brief: 'Use the premise.', tests: [{ premises: { p: 'P' }, goal: 'P' }],
    solution: ['goal <- p'],
  }
  const proof = await registeredBoardPreview(['circuit', 'logic'], { id: proofTask.id, tasks: [proofTask] })
  assert.ok(proof.html)
  assert.equal(evaluatePlay(proof.kernel, proofTask, proofTask.solution, proof.context).verdict.pass, true)
})

test('a robot board renders and checks work against the same prepared world', async () => {
  const { WORLDS } = await loadModule(new URL('../packages/state-graph/core/model/worlds.js', import.meta.url).pathname)
  const task = {
    id: 'sample/robot', play: 'state-graph/circuit', world: 'state-graph/grid',
    tests: [{ R: 1, C: 2, given: { '0,0': 7 } }], expected: [7], solution: ['cell <- view.left'],
  }
  const level = {
    id: task.id, robot: 'state-graph/scout', mission: { goal: 'Copy the previous cell.', how: 'Connect the sensor.' },
    debrief: { title: 'Done', body: [] }, tasks: [task],
  }
  const { html, context, kernel } = await registeredBoardPreview(['circuit', 'table', 'state-graph'], level, { tableWorlds: WORLDS })
  assert.ok(html)
  assert.equal(evaluatePlay(kernel, task, task.solution, context).verdict.pass, true)
  assert.equal(evaluatePlay(kernel, task, ['cell <- view.up'], context).verdict.pass, false)
})

test('table view registers and renders escaped scenes independently of any robot catalog', async () => {
  const core = createPluginKernel()
  registerTable(core.forPackage('table', 'core'))
  const view = await loadModule(new URL('../packages/table/view/index.jsx', import.meta.url).pathname)
  view.register(core.forPackage('table', 'view'))
  const renderer = core.tables.display.get('table/scene')({ W: { start: 'S', end: 'E' }, robots: {}, icons: {} })
  const svg = renderer.sceneSVG({ cells: [{ id: 'a', x: 0, y: 0, w: 64, h: 64, value: '<unsafe>' }], edges: [] })
  assert.match(svg, /&lt;unsafe&gt;/)
  assert.doesNotMatch(svg, /<unsafe>/)
})

test('the robot window shows intrinsic sweep values and recorded table values', async () => {
  const { robotWindow } = await loadModule(new URL('../packages/table/view/ui/robotDrawing.js', import.meta.url).pathname)
  const { robotOf } = await loadModule(new URL('../packages/table/core/model/robots.js', import.meta.url).pathname)
  const { WORLDS } = await loadModule(new URL('../packages/state-graph/core/model/worlds.js', import.meta.url).pathname)
  const picture = robotWindow({
    world: WORLDS['state-graph/parts'], test: { s: 'cats', dict: { cats: 0, ats: 2 } }, robot: robotOf('state-graph/broom'),
    task: { facts: [], given: { offers: { view: ['seg', 'cost'], facts: [] } } },
    cell: { i: 4, id: '4' }, shown: new Map([['0', 5], ['1', null]]), reads: new Set(['0', '2']),
    empty: new Set(['2']), lit: ['cost'],
  })
  const [prior, cost] = picture.win.arm.sweeps
  assert.deepEqual(cost.cells.map(({ value }) => value), ['0', '2', '—', '—'])
  assert.deepEqual(prior.cells.map(({ value, state }) => [value, state]), [['5', 'read'], ['—', ''], ['', 'empty'], ['', '']])
})

test('channel display reveals the result only after submission', async () => {
  const kernel = createPluginKernel()
  const view = await loadModule(new URL('../packages/vision-complete/view/index.jsx', import.meta.url).pathname)
  view.register(kernel.forPackage('vision-complete', 'view'))
  const channels = kernel.tables.display.get('vision-complete/appleChannels')
  const decision = kernel.tables.display.get('vision-complete/appleDecision')
  const display = renderToString(createElement(channels, { ctx: { view: { channels: [[0, 0.5, 1]] } } }))
  assert.ok(display)
  const feedback = (revealed, pass) => renderToString(createElement(decision, { ctx: { revealed, pass } }))
  assert.equal(feedback(false, false), '')
  const results = [feedback(true, false), feedback(true, true)]
  for (const result of results) assert.ok(result)
  assert.notEqual(...results)
})

test('text answers pair with the shell and render the registered preview', async () => {
  const kernel = createPluginKernel()
  registerText(kernel.forPackage('text', 'core'))
  const view = await loadModule(new URL('../packages/text/view/index.jsx', import.meta.url).pathname)
  view.register(kernel.forPackage('text', 'view'))
  const task = { play: 'text/answer' }
  kernel.pair([task], true)
  const { preview } = kernel.tables.playView.get(task.play)
  const input = renderToString(createElement(preview, { task, work: 'sample answer' }))
  assert.ok(input)
  const choices = renderToString(createElement(preview, { task: { ...task, choices: ['First', 'Second'] }, work: 'Second' }))
  assert.ok(choices)
})

test('the installed optimization view settles a task pass', async () => {
  const { contentRoot, resolveLayers } = await import('../games/kit/engine/resolver.js')
  const { packageEntries } = await import('../games/kit/engine/plugin-node.js')
  const { completionResult } = await import('../games/kit/engine/completion-result.js')
  const { fresh, passed } = await import('../games/kit/shell/progress.js')
  const contentDir = contentRoot()
  const { layers } = resolveLayers({ package: 'optimization', root: contentDir })
  const entries = await Promise.all(packageEntries(layers, contentDir).map(async ({ id, core, view }) => ({
    id, core: await loadModule(core), view: view && await loadModule(view),
  })))
  const kernel = await registerPlugins(entries, { view: true })
  const { configureGame } = await loadModule(new URL('../games/kit/app/compose-game.js', import.meta.url).pathname)
  const level = { id: 'sample/level', tasks: [{ key: 'sample/first' }, { key: 'sample/second' }] }
  const content = { registries: { 'optimization/goal': {
    'sample/time': { rank: [{ metric: 'time', direction: 'min' }], label: '{time} s' },
  } } }
  const game = configureGame({ byId: { [level.id]: level } }, content, kernel)
  const first = passed(game, fresh(), level, 0, completionResult({ time: 4 }))
  const second = passed(game, first, level, 1)
  assert.deepEqual(second.solved, [level.id])
  assert.deepEqual(second.results, { 'sample/first': { 'sample/time': { values: { time: 4 } } } })
})
