import { completionResult } from 'kernel'
import { partsFor, packedView } from './board/board-parts.js'
import { sourceOf, srcNode } from "../core/wire-source.js"
import { openCircuit } from "../core/board-view.js"
import { TaskStatements, VIEWS, valueText } from 'kernel/view'

import { useCallback, useMemo, useRef, useState } from 'react'
import { SignalHead, SignalValue, signalText, usePlayOptions } from 'kernel/view'
import { InteractiveDrawing } from 'kernel/view'

import { default as TracePanel } from './TracePanel.jsx'

import { stagesOf } from "../core/stages.js"
import { CircuitBoard } from 'lucide-react'
import { MISSING } from "../core/circuit.js"
import { traceSteps } from '../core/trace.js'
import { viewAt } from '../core/trace.js'

import { isPart, outputsOf } from "../core/board/model.js"
import { numberAt } from "../core/board/card-order.js"
import Glyph from "./board/Glyph.jsx"
import BoardLabel, { BoardLabelContext } from './board/BoardLabel.jsx'
import { isFixed } from "../core/board/presets.js"
import { runTestGroups, splitTests, TEST_WORDS } from 'kernel/view'

import CircuitLevel, { useLevelBoard, useLevelRun } from "./CircuitLevel.jsx"
import { rowsOf } from 'kernel/view'

import { SettingsContext } from 'kernel/view'

import { Results } from 'kernel/view'

import { failureText, reportedFailure } from 'kernel/view'

import { failureOf } from 'kernel/view'

import { ViewScope } from 'kernel/view'

import { valueKey } from 'kernel/view'

import { Show } from 'kernel/view'

import { PlaneExtent } from 'kernel/view'

import { extentOf } from 'kernel/view'

import { L } from "kernel/view"
import { T } from 'kernel/words'

import { WORDS } from './words.js'

import { circuitWorkStamp, lookupBoard } from "../core/board/packed-boards.js"
import { definedItem } from "./parts/faces.jsx"
import { optionsOf } from "../core/parts/define.js"
import { withDefinitions } from "./defined.js"
import { useEdit } from 'kernel/view'

import { PHONE, useMedia } from 'kernel/view'

import Readouts from "./Readouts.jsx"
import { Brief, TaskNavigation } from 'kernel/view'

import { CaseTable } from 'kernel/view'

import { StepLog } from 'kernel/view'

import { useTraining } from "./TrainingControls.jsx"
import "./training.css"

// The level screen of a domain on the circuit base (engine/circuit-preset.js, the game's course read: `course`), on
// the kit's circuit level (CircuitLevel.jsx): the level's fixed cards down the left and right
// (named by the ports its task gives them), the parts it holds between, the parts the player built as packed parts
// that open to show the board they run. A run plays every test in turn and stops on the first that fails; hidden tests
// run with every run but say only how many fail, and join the list once the level is solved. A board run tick by tick
// (the board's `ticks`) plays a tick a step, every card showing its value at the tick shown and the results' time axis
// following along; a board run once plays every card the engine computes, a step each, or, `judged`, checks every test
// at once and shows each test's whole run. Under the board, the kit's results area (views/Results.jsx): the rows the
// task lays out (`results`) or the domain's default ones, of the entries the domain offers.
//
// A domain brings only what is its own:
//   course                the course read (engine/board-works.js circuitWorks): forTask(task) → the task's view (its
//                         `defined`, when it registers parts of its own per task: engine/board-view.js)
//   cards                 { type: { name, desc, icon, family } } its cards as the tray and boards show them (a fixed
//                         card it leaves out is drawn as a source in the family 'given', or a sink in 'end')
//   traySource?(task, type) original part of a task-local card, for tray grouping and the components box
//   run(task, board, partOf, { traced, traceCount }) → { runs, fail, pass, score?, constraint? }   each run holds fail?, error?, ticks? | trace?, …
//   (trace only the first `traceCount` tests; a test with a `label` is called by it)
//   once?(task)           on a tick board, whether this task's tests each run the board once (a run then holds a trace,
//                         as on a board run once, and the results show it so)
//   show(value, { task, test })   a value in words, as a card and the results show it, in the words of the task and
//                         the test on view (a grid is drawn: ../views/Show.jsx)
//   publicInputs?(task, test) → source bindings for this visible case, before verification. No graph or runner
//                         is passed to the adapter. Ordinary circuits use test.inputs, timed boards use their lanes.
//   entries({ task, test, run, sample }) → what the results area can show of a test (../engine/views.js: an entry a
//                         port, with its shape and the values given, got and wanted; on the sample, test is null and
//                         `sample` the reference board's run on it)
//   figure?({ task, test, run, at }) → a picture of the test by the results (a scene it stands for): `run` once there
//                         is one to show (on a board run tick by tick, from its first tick), `at` the tick shown
//   judged                a board run once is checked in one go, with nothing to step through
//   sample?(task, board) → the board's run on the task's `sample`, a tab after the tests, never judged (judged boards)
//   ready?(board, task, parts, before)   prepare the entire board with its active wiring, on opening and every
//                         change, `before` the board the change was made on (a preset locked back in, names followed…)
//   settings?(node, ctx)  a card's pickers: [{ key, label, value, options: [[value, label], …] }]
//   defaults?(type)       a new card's settings
//   portLabels?           { type: { port: label } }               defined?  the game's parts.json parts (CircuitLevel)
//   inspect?(node, ctx)   what a defined part's detail shows of its values (by default, as its card)
//   settingControls?(task, test) renderers for settings provided by this play
//   partsPanel?           a component for the tray's folded parts, given { task, shown, groups, place } (CircuitLevel
//                         trayPanel), in place of the kit's list behind 「更多」 and in an empty slot's sheet
//   partFace?(task, test, run, options) → frame(drawn, { def, slot, node, ctx, set }): what stands on a defined
//                         part's face in place of the kernel's drawing of it (parts/faces.jsx)
//   useRunOptions?()      a hook giving more options for `run` (a player's setting the domain runs by), the same
//                         object until one changes; `context` and `partFace` receive them last
//   context?(task, test, run, options)  what a resource sees when it works out a setting's options (`from`)
//   sheet?(node, ctx, set), details   a card's detail (CircuitLevel sheet; set as settings' is), offered from desktop
//                         card headers too (details); on a board run tick by tick, by default its settings and each of
//                         its values tick by tick so far, each switched between its views there (tickDetail)
//   card?                 faces of a card over the base's (CircuitLevel card)
//   canvas                { height } of a part's card on the desktop board
//   words                 what the game calls its tests (../engine/tests.js TEST_WORDS)
//   says?                 { go?, done?, pass?, fail? } the run button's words, and a table's verdicts
//   table?(task) → play   the tests are the rows of a table (CaseTable.jsx, its target column the play's),
//                         picked there rather than in tabs; a run goes down it a row at a time, with no steps inside
//   told?(task, test) → [{ label?, text }]   lines the task says, under it (a sentence, a script to follow)
//   usePreferredTest?(tests) → index of the case shown first, without moving it in the run
//   useDisplayTask?(task, test) → the task's presentation for this case, never used for computation
//   readouts?(task, board, report) → [{ value, label }]   the numbers under the task (Readouts.jsx)
//   log                   a board run once keeps a step log under its results (StepLog.jsx): every step run so far, the
//                         card named after the built parts it is in, what it gave or why it failed, the current one marked
//   stepNote?(entry, run) what a step did, beside its card's name in the log (words or null)
//   typeset?(value, { task, test, run }) → an element: how a card draws a value (logic sets formulas in TeX)
//   reportAside?({ run, task })  optional report content above the desktop run controls
//   report?               with results: 'report', the report's own view in place of the step log: a component given
//                         { steps (traceSteps', so far), at, started, run, task, test, show }
//   className             the domain's class on the level

const finalFailure = (run) => run.fail?.at?.tick === undefined ? reportedFailure(run) : run.error

/** A setting picked from a list, on a card. */
function CardField({ label, value, options, onChange, disabled }) {
  return (
    <label className="cs-field">
      <span>{L(label)}</span>
      <select value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)} onPointerDown={(e) => e.stopPropagation()}>
        {options.map(([v, text]) => <option key={v} value={v}>{L(text)}</option>)}
      </select>
    </label>
  )
}

/** What a card shows of a value (the kit's card scene, ../views/Show.jsx, in the view kept for it: `of`), or why it
 * has none. A card wired all round whose input never came (`waiting`: a part before it failed) is no card to wire. */
function Value({ value, error, show, of, views, idle = false, waiting = false }) {
  if (value === undefined) return !error || error === MISSING
    ? <Show value={null} scene="card" text={() => ((idle && !error) || waiting ? '—' : WORDS.notWired)} />
    : <span className="cs-error">{L(error)}</span>
  return <Show value={value} scene="card" text={show} of={of} views={views} />
}

/** A packed part has no step of its own in a trace, only its cards' (under its id, `path`): once a run is past the
 *  last of them, the part shows what it gave, as it does before the run is played. */
function withPackedResults(view, run, upTo) {
  if (!(run.values instanceof Map)) return view
  const last = new Map()
  run.trace.forEach((entry, k) => { if (entry.path?.length) last.set(entry.path[0], k) })
  const values = new Map(view.values)
  for (const [key, value] of run.values) {
    const done = last.get(srcNode(key))
    if (done !== undefined && done <= upTo && !values.has(key)) values.set(key, value)
  }
  return { ...view, values }
}

const noWorld = () => null
const noPreferredTest = () => undefined
const sameDisplayTask = (task) => task
const noRunOptions = () => undefined

function useBoardParts({ screen, course, base, cards, portLabels, defined, ready, traySource }) {
  const { flags, level: { source: level } } = screen
  const { shown: palette, folded, types } = useMemo(() => base.offerIn(level, flags), [base, level, flags])
  const has = useMemo(() => base.holdsIn(level, flags), [base, level, flags])
  const parts = partsFor(level, base, { cards, portLabels, defined, traySource })
  return {
    has, circuit: base, parts,
    packed: packedView(course, { cards, portLabels, defined, traySource }), palette, folded, types,
    held: new Set(types),
    hold: (graph, before) => ready ? ready(graph, level, parts, before) : graph,
  }
}

export default function CircuitScreen({ screen, course, cards, traySource, run: runOn, show: showOf, entries, publicInputs, settle, figure, judged = false, progressive = false, once, timeline, sample, ready, fresh, clearable, settings, defaults, portLabels = {}, defined: gameDefined = null, inspect, sheet, details = false, card: faces = {}, canvas = { height: 120 }, words = TEST_WORDS, says = {}, table = null, told, readouts, valueViews, viewControls, settingControls, partFace, partsPanel: PartsPanel, context, training, testLabel, usePreferredTest = noPreferredTest, useDisplayTask = sameDisplayTask, useRunOptions = noRunOptions, useWorld = noWorld, log = false, stepNote, report: Report, reportAside, typeset, revealOnPass = false, showResults: standardResults = true, reportOnly = false, outputTarget = false, defaultPreview = false, tileSettings = true, taskBoard, className = '' }) {
  const { game, level: entry, solved, progress } = screen
  const level = entry.source
  const policy = table?.(level)
  const previewCase = level.previewCase ?? policy?.previewCase ?? defaultPreview
  const showTarget = policy ? policy.target === 'shown' : level.showTarget === true
  const showResults = standardResults || previewCase || showTarget
  const { signals } = usePlayOptions()
  const base = course.forTask(level)
  const rawDefined = base.defined ?? gameDefined
  const { board: kind, BUILT, parts: builtDefinitions } = base
  const onPhone = useMedia(PHONE)
  const timed = Boolean(timeline) && !once?.(level)
  base.syncOwn(progress.built)
  const useParts = game.useCircuitParts ?? useBoardParts
  const partState = useParts({ screen, course, base, cards, portLabels, defined: gameDefined, defaults, settings, ready, traySource })
  const { has, known, circuit, resolve, parts: originalParts, packed, palette, folded, types, held, hasPersonal,
    hold, publish, library, notice, render } = partState
  const parts = useMemo(() => !Object.keys(signals).length ? originalParts : {
    ...originalParts,
    label(node) {
      const key = node.params?.name ?? node.id
      return originalParts.role(node) === 'source' && Object.hasOwn(signals,key)
        ? signals[key].label : originalParts.label(node)
    }
  }, [signals,originalParts])
  const defined = useMemo(() => rawDefined && withDefinitions(rawDefined, (type, base) => has.definition?.(type, base)), [rawDefined, has])
  const pass = (result, graph) => { publish?.(graph); screen.solve(result, graph) }
  const opening = () => circuit.opening(level, progress)
  const state = useLevelBoard(screen, {
    open: (saved) => openCircuit(circuit, level, progress, saved, hold),
    fresh: () => hold(fresh ? fresh(level) : opening()),
    clearable,
  })
  const board = ready ? { ...state, change: (next, options) => state.change(hold(next, state.circuit, options?.projected), options) } : state
  const { circuit: drawn, change } = board
  const [cardOrder, setCardOrder] = useState([])
  const onCardOrder = useCallback((order) => {
    setCardOrder((previous) => previous.length === order.length && previous.every((id, i) => id === order[i]) ? previous : order)
  }, [])
  const practice = useTraining(level, drawn, change, training, hasPersonal?.(drawn) ? resolve : undefined)
  const stages = useMemo(() => stagesOf({ task: level, board: board.circuit, chain: circuit.stageChain(level, progress.built), isFixed: (n) => kind.isFixed(n.type) }), [level, board.circuit, circuit, progress.built, kind])
  const [alreadySolved] = useState(solved)
  const runOptions = useRunOptions()
  const revealed = alreadySolved || (revealOnPass && solved)
  // Only the public givens belong on an editing board. One submission owns one
  // immutable report, including the hidden cases. Transport controls only read it.
  const { shown: tests, hiddenCount } = useMemo(() => splitTests(level, revealed), [level, revealed])
  const signature = useMemo(() => circuitWorkStamp({ level, circuit: drawn, parts }, packed.open, course.runtimeReferences),
    [level, board.version, base, progress.built, library, cardOrder, runOptions])
  const batch = useMemo(() => ({ current: null }), [board.version, signature])
  const calculate = (task, traceCount, previewTest) => runOn(task, drawn, base.partOf, {
    traced: true, traceCount, cardOrder, ...runOptions, ...(hasPersonal?.(drawn) && { workshopParts: resolve }),
    ...(previewTest && { previewTest }),
  })
  const prepare = () => {
    batch.current = runTestGroups(level, revealed, calculate)
    return batch.current
  }
  const reportOf = () => batch.current?.checked
  const sequential = !judged || (progressive && !level.sample)
  const first = usePreferredTest(tests)
  const stepsOf = (r) => (timed ? timeline.steps(r).map((tick) => tick.failed ? { ...tick, failed: failureText(tick.failed) } : tick) : r.trace ?? [])
  const run = useLevelRun(screen, board, {
    signature,
    at: first,
    tests: [...tests.map((t, k) => ({ label: L(t.label ?? testLabel?.(level, t, k) ?? words.label(k)), hidden: t.hidden })), ...(judged && level.sample ? [{ label: L(WORDS.sample), sample: true }] : [])],
    ...(sequential
      ? { prepare, steps: {
        of: (k) => (table || judged ? [] : stepsOf(reportOf().runs[k])),
        check: (k) => L(finalFailure(reportOf().runs[k])) || (failureOf(reportOf().runs[k]) ? L(T('未通过')) : ''),
        get final() { return L(reportOf()?.constraint) },
      } }
      : { judge: () => {
        const {checked,report}=prepare()
        return { pass: checked.pass, results: report.runs.map((r) => ({ pass: !failureOf(r), reason: L(finalFailure(r)) ?? '' })) }
      } }),
    hidden: hiddenCount ? {
      count: hiddenCount,
      get failed(){return batch.current?.hidden?.failed ?? 0},
      words: {
        note: L(words.note(hiddenCount)),
        failed: (n) => L(words.failed(n, hiddenCount)),
      },
    } : null,
    result: () => completionResult(reportOf().score),
    onSolve: (result) => pass(result, drawn),
    ...(useWorld !== noWorld && {
      guard: () => surface.guard?.(),
      onFail: (last) => surface.fail?.(last, reportOf().runs),
      onSolve: (result) => surface.solve ? surface.solve(result) : pass(result, drawn),
    }),
  })

  const checked = reportOf()
  const onSample = Boolean(level.sample) && run.at === tests.length
  const sampled = useMemo(() => onSample && checked ? { run: sample(level, drawn), want: sample(level, level.solution) } : null,
    [onSample, checked, level, run.revision])
  const whole = judged || Boolean(table)
  const onView = tests[run.at] ?? null
  const hasPlayback = Boolean(run.run && run.at <= run.run.test)
  const ended = Boolean(checked && (sequential ? run.result : run.over))
  // Never populate the submitted report from a preview. In particular, selecting a
  // different row must not preserve the previous result or reveal any later rows.
  const editing = !run.run && !run.verdict
  const preview = useMemo(() => {
    if (!editing || !previewCase || !onView) return null
    return calculate({ ...level, tests: [onView], hidden: [] }, 1, onView).runs[0] ?? null
  }, [editing, previewCase, run.revision, run.at, level, onView])
  const pending = useMemo(() => {
    const sources = !timed && onView ? (publicInputs ? publicInputs(level, onView) : onView.inputs) : null
    return {
      values: new Map(Object.entries(sources ?? {})), errors: new Map(), idle: true,
      trace: [], outputs: {}, checks: [], ticks: [], want: timed && onView ? level.want?.(onView) ?? {} : {},
    }
  }, [level, onView, publicInputs, timed])
  const runOf = sampled ? sampled.run : ((ended || (hasPlayback && !whole)) && checked?.runs[run.at]) || preview || pending
  const shown = run.playback.shown(run.at)
  const displayTask = useDisplayTask(level, onView)
  const display = { task: displayTask, test: onView, run: runOf }
  const show = (v) => showOf(v, display)
  // What a card draws of a value: the domain's own drawing (`typeset`), else its words.
  const cardShow = typeset ? (v) => (v === undefined || v === null || typeof v === 'string' ? show(v) : typeset(v, display)) : show
  const at = shown.list.length ? (shown.at >= 0 ? shown.at : shown.list.length - 1) : -1
  const tick = timed && at >= 0 ? timeline.steps(runOf)[at] : null
  // Only reached steps belong on the board.
  const stepwise = reportOnly && !whole && !timed
  const tested = useMemo(() => {
    const reached = new Set(drawn.nodes.filter((n) => kind.isFixed(n.type) && !drawn.wires.some((w) => w.to === n.id)).map((n) => n.id))
    for (let grew = true; grew;) {
      grew = false
      for (const w of drawn.wires) if (reached.has(srcNode(w.from)) && !reached.has(w.to)) { reached.add(w.to); grew = true }
    }
    return reached
  }, [drawn, kind])
  const inputs = () => [...runOf.values ?? []].filter(([from]) => !tested.has(srcNode(from)) || kind.isFixed(drawn.nodes.find((n) => n.id === srcNode(from))?.type))
  const played = () => {
    if(!runOf.trace) return ended ? runOf : pending
    const base = withPackedResults(viewAt(runOf.trace, at), runOf, at)
    // Played through, a run may settle its board on the way to its result rather than on its last step (a search).
    const values = settle && at >= runOf.trace.length - 1 ? settle(runOf, base.values) : base.values
    const view = { ...base, values, played: { run: runOf, upTo: at } }
    return stepwise ? { ...view, values: new Map([...inputs(), ...view.values]), idle: true } : view
  }
  const computed = timed ? tick ?? pending : whole || !hasPlayback ? runOf : played()

  const failWorld = ({ panel, ...info }) => screen.fail(panel ? { ...info, extra: <TracePanel panel={panel} /> } : info)
  const surface = useWorld({ screen: { ...screen, fail: failWorld, solve: (result) => pass(result, drawn) }, workshopParts: hasPersonal?.(drawn) ? resolve : undefined, task: level, test: onView, run, report: runOf, preview, held, at, ended, circuit: drawn, change, version: run.revision })
  const view = surface?.value ?? computed

  // Entries provide the expected values. The runner owns each output's correctness, including checks beyond equality.
  const test = onSample ? null : tests[run.at]
  const upTo = (list) => list.map((v, t) => (run.run && t <= at ? v : undefined))
  const testEntries = table && !outputTarget ? [] : entries?.({ ...display, test, sample: sampled?.want ?? null, judged: ended }) ?? []
  const offered = testEntries.map((e) => {
    if (!('got' in e)) return e
    if (preview) return { ...e, pass: null, difference: false }
    if (timed) return { ...e, got: upTo(e.got) }
    return ended ? e : { ...e, got: undefined }
  })
  const targetOf = (node, ctx) => outputTarget && !ctx.path.length && ctx.board.parts.role(node) === 'sink'
    ? offered.find((entry) => entry.of === node.id && entry.want !== undefined)
    : undefined
  // A board with one output and no checks of its own is judged at it: the test's verdict is its.
  const outputCheck = (node) => !preview && !sampled && (run.result || (whole && runOf.outputs?.[node.id] !== undefined))
    ? runOf.checks?.find((check) => check.name === node.id) ?? (!runOf.checks && kind.portsOut(level).length === 1 ? run.result : undefined)
    : undefined
  const withTargetClass = (other) => (node, ctx) => {
    const check = targetOf(node, ctx) && outputCheck(node)
    const tone = check ? (check.pass ? 'is-target-pass' : 'is-target-fail') : ''
    return [other?.(node, ctx), tone].filter(Boolean).join(' ')
  }

  const setParam = (node, ctx, key, value) => {
    if (!ctx.readOnly) ctx.setParams(node, { ...node.params, [key]: value })
  }
  // A card shows its value; a card on the right, what reaches it (as its own value: the output's view).
  const valueOf = (node, key, v) => v.values.get(sourceOf(node.id, key))
  // Missing an input with every port wired: the part before it gave nothing.
  const waitingOn = (node, ctx) => ctx.view.errors.get(node.id) === MISSING
    && ctx.board.parts.inputs(node).every((port) => ctx.board.circuit.wires.some((w) => w.to === node.id && w.port === (port?.name ?? port)))
  const value = (node, ctx) => {
    if(runOf === pending && ctx.board.parts.role(node) === 'sink') {
      const wired=ctx.board.circuit.wires.some(w=>w.to===node.id)
      return <span className="waiting-for-check">{wired ? L({zh:'待验证',en:'Awaiting check'}) : L(WORDS.notWired)}</span>
    }
    const into = valueOf(node, null, ctx.view) === undefined && ctx.board.parts.role(node) === 'sink' && ctx.board.circuit.wires.find((w) => w.to === node.id)
    const of = valueKey(ctx, node.id)
    const drawn = into ? ctx.view.values.get(into.from) : valueOf(node, null, ctx.view)
    const id = node.params?.name ?? node.id
    if (!ctx.path.length && ctx.board.parts.role(node) === 'source' && Object.hasOwn(signals,id)
        && (typeof drawn === 'boolean' || drawn === 0 || drawn === 1)) {
      return <SignalValue id={id} def={signals[id]} label={signals[id].label} value={drawn} />
    }
    return into ? <Value value={ctx.view.values.get(into.from)} error={ctx.view.errors.get(srcNode(into.from))} show={cardShow} of={of} views={valueViews?.(ctx.board.level ?? level, node, drawn)} idle={ctx.view.idle} /> : <Value value={valueOf(node, null, ctx.view)} error={ctx.view.errors.get(node.id)} show={cardShow} of={of} views={valueViews?.(ctx.board.level ?? level, node, drawn)} idle={ctx.view.idle} waiting={waitingOn(node, ctx)} />
  }
  // A card with several outputs shows their values at its ports, and here only why it gives none.
  const failure = (node, ctx) => {
    const error = ctx.view.errors.get(node.id)
    return error && error !== MISSING && outputsOf(ctx.board.parts, node).every(({ key }) => valueOf(node, key, ctx.view) === undefined) ? <span className="cs-error">{L(error)}</span> : null
  }
  const showsValue = (node, ctx) => !ctx.board.parts.outputs(node) || (ctx.board.parts.role(node) === 'source' && outputsOf(ctx.board.parts, node).some(({ key }) => key === null))
  const cardSettings = (node, ctx) => settings?.(node, { ...ctx, task: ctx.board.level ?? level }).map(({ key, label, value, options }) => (
    <CardField key={key} label={label} value={value} options={options} disabled={ctx.readOnly || isFixed(node, key)}
      onChange={(picked) => setParam(node, ctx, key, options.find(([option]) => String(option) === picked)[0])} />
  ))
  const body = (node, ctx) => {
    const target = targetOf(node, ctx)
    if (target) return <div className="cs-card"><Show value={target.want} shape={target.shape} scene="card" text={cardShow} of={valueKey(ctx, node.id)} /></div>
    const drawing = ctx.path.length ? null : surface?.cardDrawing?.(node, ctx.readOnly)
    const choices = ctx.readOnly || ctx.path.length ? [] : surface?.choices?.(node) ?? []
    return (
      <div className="cs-card">
        {drawing && <InteractiveDrawing {...drawing} />}
        {choices.length > 1 && <CardField label={T('操作')} value={node.type} options={choices} onChange={(type) => surface.swap(node, type)} />}
        {cardSettings(node, ctx)}
        {showsValue(node, ctx) && value(node, ctx)}
      </div>
    )
  }
  // A card's detail on a board run tick by tick: each of its values (a sink: what reaches it) over the ticks so far, a
  // lane each in the detail scene; the shape a port's results row gives it, else bits while every value is 0 or 1.
  // Inside a packed part, what its card shows.
  const lanesOf = (node, { board: b }) => {
    if (b.parts.role(node) !== 'sink') return outputsOf(b.parts, node).map((o) => ({ key: sourceOf(node.id, o.key), of: sourceOf(node.id, o.key), label: o.key === null ? null : o.label }))
    const into = b.circuit.wires.find((w) => w.to === node.id)
    return into ? [{ key: into.from, of: node.id, label: null }] : []
  }
  const shapeOf = (of, values) => offered.find((e) => e.of === of)?.shape ?? (values.every((v) => v === 0 || v === 1 || v === null) ? 'bits' : 'ticks')
  const tickDetail = (node, ctx) => {
    const lanes = ctx.path.length ? [] : lanesOf(node, ctx)
    if (!lanes.length) return body(node, ctx)
    const seen = timeline.steps(runOf).slice(0, at + 1)
    return (
      <div className="cs-card">
        {cardSettings(node, ctx)}
        {lanes.map(({ key, of, label }) => {
          const values = seen.map((t) => t.values.get(key) ?? null)
          return <Show key={of} value={values} shape={shapeOf(of, values)} scene="detail" of={valueKey(ctx, of)} label={label} text={show} />
        })}
      </div>
    )
  }
  const detailBody = sheet ? (node, ctx) => sheet(node, ctx, (key) => (v) => setParam(node, ctx, key, v)) : timed ? tickDetail : body
  const targetDetail = (node, ctx) => {
    if (!targetOf(node, ctx)) return detailBody(node, ctx)
    const check = outputCheck(node)
    const status = check && L(check.pass ? WORDS.passed : check.reason)
    return <>{body(node, ctx)}{status && <p className={`rv-verdict ${check.pass ? 'is-pass' : 'is-fail'}`}>{status}</p>}</>
  }
  // A defined part shows each output's value; with several, none of its own (its detail, `inspect`'s).
  // What the task holds of a defined part's setting (../course.js holds): null when every value, [] when not the
  // setting itself, else the values it holds. A setting the course's part has none of is the board's own (a machine
  // board's rule part picks its rules on a part the course knows as a lemma): the course holds nothing back of it.
  const allowed = useMemo(() => (type, key) => {
    const setting = defined?.of(type)?.setting[key]
    if (!setting) return null
    if (has.definition && !has.definition(type)?.setting?.[key]) return null
    if (!has(type, key)) return []
    const open = setting.options?.map((o) => o.value).filter((v) => has(type, key, String(v)))
    return !open || open.length === setting.options.length ? null : open
  }, [defined, has])
  // A setting's options worked out on a card: by its resource, on what is wired into the card on the test on view and
  // the board it sits on.
  const insOf = (node, ctx) => Object.fromEntries((ctx?.board?.circuit ?? drawn).wires.filter((w) => w.to === node.id).map((w) => [w.port, ctx?.view?.values.get(w.from)]))
  const definedFaces = useMemo(() => defined && {
    ...defined,
    allowed,
    controls: settingControls?.(displayTask, onView),
    frame: partFace?.(displayTask, onView, runOf, runOptions),
    options: (def, setting, node, ctx) => optionsOf(setting, def, { params: node?.params, ins: node ? insOf(node, ctx) : {}, ctx: { ...context?.(displayTask, onView, runOf, runOptions), node, graph: ctx?.board?.circuit } }, defined.ops),
    value: (node, ctx, output, face) => (face === 'detail' && inspect ? inspect(node, ctx) : output != null ? <Value value={valueOf(node, output, ctx.view)} error={ctx.view.errors.get(node.id)} idle={ctx.view.idle} waiting={waitingOn(node, ctx)} show={cardShow} of={valueKey(ctx, sourceOf(node.id, output))} views={valueViews?.(ctx.board.level ?? level, node, valueOf(node, output, ctx.view))} /> : ctx.board.parts.outputs(node) ? failure(node, ctx) : value(node, ctx)),
  }, [defined, inspect, allowed, level, displayTask, onView, drawn, runOf, valueViews, settingControls, partFace, runOptions])

  const itemOf = (type) => {
    if (known?.(type)) return { type, label: resolve.definition(type).name, desc: resolve.definition(type).description, icon: CircuitBoard, family: 'built', packed: true }
    const fresh = entry.fresh?.includes(type)
    if (BUILT[type]) {
      const b = builtDefinitions[type]
      // A part the player builds (a lemma with its own inside) keeps its name and description on its card.
      return { type, label: b.name ?? cards[type]?.name, desc: b.desc ?? cards[type]?.desc, icon: CircuitBoard, family: 'built', packed: true }
    }
    if (defined?.of(type)) return definedItem(type, defined.of(type), { fresh }, allowed)
    return { type, label: cards[type].name, desc: cards[type].desc, icon: cards[type].icon, family: cards[type].family, fresh }
  }
  const trayItemOf = (type) => {
    const item = itemOf(type)
    const source = traySource?.(level, type)
    return source ? { ...item, traySource: source } : item
  }

  const verdict = !sampled && ended && (reportedFailure(runOf) ?? (runOf.fail?.at?.tick !== undefined ? failureText(runOf.fail) : null))
  // A task may draw a shape in views of its own (its `views`): on its cards, in its results and its details.
  const views = useMemo(() => (level.views ? { ...game, views: level.views } : game), [game, level.views])
  // A proof goal on the board is part of the problem statement. Only mask
  // the monitor's expected values, including comparison overlays and scales.
  const onlyOutputs = reportOnly || !standardResults
  const monitored = offered.flatMap((entry) => {
    if (!('want' in entry)) return onlyOutputs ? [] : [entry]
    if (onlyOutputs && !previewCase && !showTarget) return []
    if (!showTarget && entry.got === undefined && entry.shape === 'grid') return []
    return [{
      ...entry,
      ...(onlyOutputs && { label: T('输出') }),
      ...(!showTarget && { want: undefined, difference: false }),
    }]
  })
  const rows = showResults ? rowsOf(level.results, monitored, views.views) : []
  // Arrows in the plane share one frame across the board and the results: as far as the test's values and the whole
  // run's reach, so it holds still while a run plays.
  const extent = extentOf([...(runOf?.values?.values() ?? []), ...monitored.flatMap((e) => [e.given, e.want, e.got])].filter((v) => VIEWS.plane.fits(v)))
  // Each value's view is kept by task; a port may say the one it starts in, and in the studio's editor switching a
  // port's view writes it there.
  const authoring = useEdit()
  const profileScan = useState(0.5)
  const scope = useMemo(() => {
    const ports = [...kind.portsIn(level), ...kind.portsOut(level)]
    const names = new Set(ports.map((p) => p.name))
    return {
      scope: entry.key,
      controls: viewControls?.(level),
      authoring: Boolean(authoring),
      starts: Object.fromEntries(ports.filter((p) => p.view).map((p) => [p.name, p.view])),
      author: (of) => (authoring && names.has(of) ? (view) => authoring.start({ port: of, view }) : null),
    }
  }, [entry.key, level, kind, authoring, viewControls])
  const scene = surface?.drawing ? <><InteractiveDrawing {...surface.drawing} />
    {surface.note && <p className="circuit-world-note">{L(surface.note)}</p>}
    {surface.returnAction && <button className="kit-btn circuit-world-return" type="button" onClick={surface.returnAction.onClick}>{L(surface.returnAction.label)}</button>}
    <TracePanel panel={surface.after} /></> : figure?.({ task: level, test, run: (timed ? run.run : ended || onSample) ? runOf : null, at: timed && run.run ? at : -1 })
  // The step log of a board run once: the steps shown so far, each card named on the board it is on (a built part's
  // inside, at any depth), its value in the words of the task and the test on view.
  const logged = showResults && log && !timed && !whole && hasPlayback && runOf?.trace
  const named = useMemo(() => {
    if (!logged) return []
    const boardAt = lookupBoard({ circuit: drawn, level, parts }, packed.open)
    // Each step is marked by the card's icon and, on the level's own board, its visible number.
    const markOf = (e) => {
      const at = boardAt(e.path ?? [])
      const node = at?.circuit.nodes.find((n) => n.id === e.id)
      if (!node || !isPart(at.parts, node)) return null
      const index = e.path?.length ? -1 : cardOrder.indexOf(node.id)
      return <span className="step-card"><Glyph part={node.type} size={18} />{index >= 0 && <span className="step-card-num"><BoardLabel label={(game.formatCardNumber ?? numberAt)(index)} /></span>}</span>
    }
    return traceSteps(runOf.trace, {
      nameAt: (path, id) => {
        const at = boardAt(path)
        const node = at?.circuit.nodes.find((n) => n.id === id)
        return node ? at.parts.label(node) : null
      },
      partName: (type) => cards[type]?.name ?? type,
      detail: stepNote && ((e) => stepNote(e, runOf)),
    }).map((step) => ({ ...step, mark: markOf(step.entry) }))
  }, [logged, runOf, drawn, level, parts, packed, cards, cardOrder])
  const stepLog = logged && <StepLog steps={named.slice(0, shown.list.length).map((s) => ({ label: s.label, mark: s.mark, detail: s.detail, value: s.value === undefined ? null : <Show value={s.value} scene="card" text={show} />, failed: s.failed }))} at={shown.at} />
  const final = judged
    ? ended && (checked.constraint || (run.hidden?.failed && run.hidden.note))
    : hasPlayback && run.run.over && run.run.final
  const outcome = <Results key={run.at} rows={rows} text={show} verdict={[verdict, final]} at={timed && run.run ? at : -1} count={timed && test ? timeline.count(test) : 0} marks={timed && ended && runOf.fail?.at?.tick !== undefined ? [runOf.fail.at.tick] : []} />
  const results = reportOnly
    // Only the run's report: a box of one size under the board, there before any run.
    ? <div className="cs-report">{outcome}{Report
      ? <Report steps={logged ? named.slice(0, shown.list.length) : []} at={logged ? shown.at : -1} started={hasPlayback} ended={ended} run={runOf} task={displayTask} test={test} show={show} phone={onPhone} />
      : stepLog || (!hasPlayback && <p className="cs-report-empty">{L(WORDS.reportEmpty)}</p>)}</div>
    : <>{outcome}{stepLog}</>
  // Only the selected preview can show an ungraded value. A submission fills rows as it reaches them.
  const ins = kind.portsIn(level)
  const out = kind.portsOut(level)[0]?.name
  const casesRef = useRef(null)
  const cases = showResults && table && (
    <div ref={casesRef} className="cs-cases">
      <CaseTable
        locked={Boolean(run.run && !run.run.over)} play={policy} inputs={ins.map(({name:key,label}) => {
          const def = Object.hasOwn(signals,key) && signals[key]
          return def ? {key,label:def.label,head:<SignalHead def={def}>{L(def.label)}</SignalHead>} : {key,label}
        })} at={run.at} select={run.select}
        rows={tests.map((t, k) => {
          const state = run.states[k]
          const selected = k === run.at && Boolean(preview)
          const got = state ? checked?.runs[k]?.outputs[out] : selected ? preview.outputs?.[out] : undefined
          return {
            values: { given: t.inputs, want: showTarget ? t.expect[out] : undefined, got },
            given: Object.fromEntries(ins.map((p) => [p.name, signalText(Object.hasOwn(signals,p.name) && signals[p.name],t.inputs[p.name], show(t.inputs[p.name]))])),
            want: showTarget ? show(t.expect[out]) : '',
            got: state || selected ? show(got) : '',
            preview: Boolean(selected && got != null),
            state,
          }
        })}
      />
      {run.over && <p className={`rv-verdict ${run.passed ? 'is-pass' : 'is-fail'}`}>{L(run.passed ? says.pass : run.run.final || says.fail)}</p>}
    </div>
  )
  // The scene comes first: beside the results on a desktop, above them on a phone.
  const strip = cases || (surface?.drawing && !rows.length ? <div className="cs-scene">{scene}{results}</div> : scene ? <div className="cs-told"><div className="cs-scene">{scene}</div><div className="cs-rows">{results}</div></div> : results)

  if (render) return (
    <SettingsContext.Provider value={views}>
      {render({ board: drawn, cards: itemOf, defined: definedFaces, tileSettings, phoneRegionLabel: faces.phoneRegionLabel })}
    </SettingsContext.Provider>
  )
  const brief = (
    <Brief game={game} level={entry} sections={taskBoard} text={surface?.text} tip={surface?.tip} hint={surface?.hint ?? level.hint}
      statement={<TaskStatements lines={told?.(level, onView, screen)} />}
      readouts={readouts && checked && <Readouts items={readouts(level, drawn, checked)} />}>
      {!onPhone && practice.panel}
    </Brief>
  )
  return (
    <SettingsContext.Provider value={views}>
      <ViewScope.Provider value={viewControls ? { ...scope, profileScan } : scope}>
        <PlaneExtent.Provider value={extent}>
        <CircuitLevel
          stages={stages}
          packaging={!surface?.busy && partState.packaging}
          onCardOrder={log || context ? onCardOrder : undefined}
          screen={screen}
          board={training ? { ...board, clear: () => { board.clear(); practice.clear() } } : surface?.busy ? { ...board, change: () => {}, clear: () => {} } : board}
          run={surface?.busy ? { ...run, select: () => {} } : run}
          className={`cs-level ${className}`.trim()}
          parts={parts}
          trayParts={definedFaces ? undefined : { ...kind.wiring(level, course), valueView: () => 'value' }}
          trayPanel={PartsPanel && ((panel) => <PartsPanel task={displayTask} {...panel} />)}
          defined={definedFaces}
          items={palette.map(trayItemOf)}
          folded={folded.map(trayItemOf)}
          types={types}
          defaults={defaults}
          tileSettings={tileSettings}
          view={view}
          card={{
            body,
            outNote: (node, key, ctx) => {
              const sensed = ctx.path.length ? undefined : surface?.portValue?.(node, key)
              if (sensed !== undefined) return L(sensed)
              const v = valueOf(node, key, ctx.view)
              if (v === undefined) return null
              return typeset && v !== null && typeof v !== 'string' ? cardShow(v) : L(show(v))
            },
            thumb: (node, ctx) => {
              const drawing = ctx.path.length ? null : surface?.cardDrawing?.(node, ctx.readOnly)
              return drawing ? <InteractiveDrawing {...drawing} /> : showsValue(node, ctx) ? value(node, ctx) : null
            },
            ...(settings && { configurable: (node, ctx) => !ctx.readOnly && settings(node, { ...ctx, task: ctx.board.level ?? level }).some(({ key, options }) => options.length > 1 && !isFixed(node, key)) }),
            ...(surface?.wireState && { wireState: (wire, ctx) => ctx.path.length ? undefined : surface.wireState(wire) }),
            resultNote: (node, _region, ctx) => <Value value={valueOf(node, null, ctx.view)} error={ctx.view.errors.get(node.id)} idle={ctx.view.idle} show={cardShow} />,
            ...faces,
            // A frame's region says at its edge what it opens with (the screen's say first), and by its result what the
            // frame gives, or why not.
            regionNote: (node, region, ctx) => {
              const own = faces.regionNote?.(node, region, ctx)
              if (own !== undefined) return own
              const v = valueOf(node, region, ctx.view)
              return v === undefined ? null : <Value value={v} show={cardShow} />
            },
            ...(outputTarget && { cardClass: withTargetClass(faces.cardClass), sinkClass: withTargetClass(faces.sinkClass) }),
          }}
          canvas={canvas}
          brief={brief}
          taskNav={<TaskNavigation level={entry} />}
          below={onPhone && practice.panel}
          describe={(n) => (known?.(n.type) ? resolve.definition(n.type).description : BUILT[n.type] ? builtDefinitions[n.type].desc ?? cards[n.type]?.desc : kind.isFixed(n.type) || !cards[n.type] ? null : game.textAt(cards[n.type], level.id, n.type)?.desc)}
          results={showResults ? strip : undefined}
          resultsFitRef={cases ? casesRef : undefined}
          aboveDock={showResults && !onPhone && reportAside?.({ run: runOf, task: displayTask })}
          keypad={surface?.pad}
          tabs={!table || !showResults}
          words={{ go: L({zh:"提交验证",en:"Submit"}), done: L(says.done ?? WORDS.passed) }}
          sheet={outputTarget ? targetDetail : sheet || timed ? detailBody : undefined}
          details={details || (!sheet && Boolean(timed))}
          packed={{
            open: packed.open,
            edit: packed.edit,
            trace: () => {
              const trace = timed ? surface?.trace ?? tick?.trace : runOf.trace
              if (!trace) return null
              return !timed && !whole && run.run && shown.at >= 0
                ? { trace, upTo: shown.at, step: trace[shown.at] }
                : { trace }
            },
          }}
        />
        {notice}
        {surface?.notice}
        </PlaneExtent.Provider>
      </ViewScope.Provider>
    </SettingsContext.Provider>
  )
}

/**
 * The screen of a domain on the circuit base, from what the domain declares (its ui/screen.js; plain data and pure
 * functions, no component of its own):
 *
 *   play         the domain's run.js whole: its runLevel, entries, and where it has them show (how a value reads; else
 *                the kit's valueText), once (which tasks run the board once per test) and settle(run, values) (the
 *                values a board shows once a run is played through, when not those of its last step)
 *   course(game) → the course read the screen plays (circuit-game.js: game.circuit)
 *   says, portLabels?, words?, canvas?, sample?, table?, figure?, told?, readouts?   as CircuitScreen
 *                takes them
 */
export function circuitScreen(config, { play, course, labelRenderer, ...declared }) {
  const played = { run: play.runLevel, entries: play.entries, publicInputs: play.publicInputs, show: play.show ?? valueText, once: play.once, settle: play.settle }
  const judged = config.judge === 'once' || config.judge === 'outputs'
  const revealOnPass = config.checks === 'afterPass'
  function Screen(screen) {
    return <BoardLabelContext.Provider value={labelRenderer ?? null}>
      <CircuitScreen screen={screen} course={course(screen.game)} defined={screen.game.defined} {...played} {...declared}
        judged={judged} defaultPreview={config.previewCase === true} revealOnPass={revealOnPass} showResults={config.results !== 'hidden'} reportOnly={config.results === 'report'} outputTarget={config.output === 'target'} tileSettings={config.tileSettings !== 'hidden'} taskBoard={config.taskBoard} className={config.layout} />
    </BoardLabelContext.Provider>
  }
  // Expose the same defaults to the editor for any play using this screen.
  Screen.assemblyOptions = { previewCase: config.previewCase, target: config.target }
  return Screen
}
