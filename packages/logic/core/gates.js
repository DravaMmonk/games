// Truth circuits (《证明完毕》's chapter of gates): a board of gates that computes a sentence's truth value from the
// values of its letters. Its test is every row of the sentence's truth table, the way 《状态之图》's robot runs one board
// on every cell: the board passes when it gives the sentence's value on every row.
//
// A gates level: { kind: 'logic/gates', target: formula text (in WORDS letters), builds?: gate type, budget?: gates allowed,
// gates }. Its `gates` are every gate its board may hold, by type: the game's primitive gates (parts.json, run as the
// kernel's defined parts) and the ones its levels build (game.json gates, each { name, desc, ports }), which run the
// board of the level that builds them (builtGates).
import { packed, runBoard } from 'circuit'
import { OUTPUTS, circuitBoard } from 'circuit'
import { boardView } from 'circuit'
import { workNodes } from 'circuit'
import { resolveSignalWords, runOutputTests, sideOf } from 'kernel'
import { FORMULA_TEXT, parse } from './formula.js'
import { say } from './notation.js'
import { lettersOf, rowsOf, valueOn } from './truth.js'
import { T } from 'kernel/words'

// Prefer the learner's sentence, including on puzzles where displaying the
// equivalent target formula would give the wiring away.
export function outputStatement(task) {
  const words = task.notation?.words ?? {}
  const label = (lang) => {
    const text = sideOf(task.outputLabel, lang)
    if (typeof text !== 'string' || !text.trim()) return null
    return resolveSignalWords(text, (id) => Object.hasOwn(words, id) ? sideOf(words[id], lang) : id)
  }
  const zh = label('zh')
  const en = label('en')
  if (zh || en) return { zh: zh ?? en, en: en ?? zh }
  return task.blind ? null : say(parse(task.target), task.notation)
}

/** A truth circuit's board: a card for each letter of the target on the left, the sentence's output on the right. */
export const GATE_BOARD = circuitBoard({
  defaultPortType: 'kernel/boolean',
  text: FORMULA_TEXT,
  cards: [
    { type: 'letter', side: 'left', of: (task) => rowsFor(task).letters.map((name) => ({ name, label: say(parse(name), task.notation) })) },
    { ...OUTPUTS, of: (task) => [{ name: 'out', label: outputStatement(task) ?? task.step ?? task.title ?? T('输出') }] },
  ],
  right: 760,
  gap: 120,
})

/** The engine's parts for a board of gates: a letter is a source, the output a sink, every gate its own part. */
export const gateParts = (gates = {}) => ({ ...GATE_BOARD.FIXED_PARTS, ...gates })

/**
 * The gates a course's levels build (game.json gates: { type: { name, desc, ports } }), each a packed part
 * (../../engine/boards.js) running the board its level (`builders[type]`) was passed with, or the level's reference
 * board: its ports are the board's letters, in order. A kept board that no longer gives its sentence on every row (the
 * player changed it after passing) leaves the gate on the reference board until the level is passed again.
 */
export function builtGates(gates, builders, ownBoard) {
  const all = {}
  for (const [type, g] of Object.entries(gates)) {
    const level = builders[type]
    const port = new Map(rowsFor(level).letters.map((letter, k) => [letter, g.ports[k]]))
    const asPart = new WeakMap()
    const portsOn = (board) => {
      if (!asPart.has(board)) asPart.set(board, { ...board, nodes: board.nodes.map((n) => (n.type === 'letter' ? { ...n, params: { ...n.params, name: port.get(n.params.name) } } : n)) })
      return asPart.get(board)
    }
    const fits = new WeakMap()
    const passes = (board) => {
      if (!fits.has(board)) fits.set(board, checkGates(level, board).pass)
      return fits.get(board)
    }
    const circuit = () => {
      const own = ownBoard(level.taskId)
      return portsOn(own && passes(own) ? own : level.partSolution)
    }
    all[type] = {
      ...g,
      ...packed({ circuit, inputs: g.ports, outputs: ['out'] }),
      inputTypes: Object.fromEntries(g.ports.map((name) => [name, 'kernel/boolean'])),
      outputType: 'kernel/boolean',
      built: true,
      opens: () => ({ circuit: circuit(), level }),
    }
  }
  return all
}

/** A level's letters (in order) and its rows, each with the value the target has on it. */
export function rowsFor(level) {
  const target = parse(level.target)
  const letters = lettersOf([target])
  return { letters, rows: rowsOf(letters).map((row) => ({ row, want: valueOn(target, row) })) }
}

/** What the board gives on one row: the engine's values, and the output (undefined when nothing reaches it). With
 *  `trace` (an array), every card computed goes onto it, the cards inside the gates the player built too. */
export function runRow(level, circuit, row, trace, parts = gateParts(level.gates)) {
  const run = runBoard(circuit, { parts, bind: row, ctx: trace ? { trace } : {} })
  return { ...run, value: run.outputs.out }
}

export const countGates = (level, circuit) => circuit.nodes.filter((n) => level.gates[n.type]).length

/** The board a level starts from: a card for each letter of its target, and the output. */
export const startGates = (level) => GATE_BOARD.startBoard(level)

/** A level's tests: a row of the target's truth table each, the letters its inputs and the target's value its output. */
export const gateTests = (level) => rowsFor(level).rows.map(({ row, want }) => ({ inputs: row, expect: { out: want } }))

const WRONG_ROW = T('这一行的结果错误')

const GATE_TESTS = {
  runTest(level, board, test, { traced = true, workshopParts } = {}) {
    const trace = []
    const run = runRow(level, board, test.inputs, traced ? trace : undefined, workshopParts)
    return { ...run, trace, row: test.inputs, want: test.expect.out, got: run.value }
  },
  check(_level, test, outputs) {
    return [{ name: 'out', pass: outputs.out === test.expect.out, reason: WRONG_ROW }]
  },
  score: (level, board, _runs, options) => ({
    steps: options?.workshopParts
      ? workNodes(board, options.workshopParts).filter(({ node }) => level.gates[node.type]).length
      : countGates(level, board),
  }),
}

const budgetFailure = ({ budget }, gates) => budget !== undefined && gates > budget
  ? T("每一行都正确，但用了 {gates} 个门，这一关最多允许 {budget} 个。", {gates, budget}) : ''

export function runGates(level, board, _parts, options) {
  const task = { ...level, constraint: ({ steps }) => budgetFailure(level, steps) }
  return runOutputTests(GATE_TESTS, task, board, options)
}

/** The truth table's checks for authoring, text play and saved boards, without animation traces. */
export const checkGates = (level, board) => runGates({ ...level, tests: gateTests(level) }, board, null, { traced: false })

/**
 * A course's truth circuits as the kernel's circuit screen reads a course read (../../engine/board-view.js): the board,
 * the gates a task holds (its `gates`), and the gates the levels build (`built`, from `builders`, the task building
 * each) as packed parts that open on the board they run.
 */
export const gateCourse = ({ built, builders, offerIn, holdsIn, syncOwn }) => boardView({ board: GATE_BOARD, parts: (task) => task.gates, built: () => built, builder: (type) => builders[type], offerIn, holdsIn, syncOwn })
