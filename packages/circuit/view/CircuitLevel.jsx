import { MonitorStepper } from 'kernel/view'
import { cue, partActivity } from 'kernel/view'
import { wireEdges } from '../core/wire-source.js'
import { T as catalogText } from 'kernel/words'
import { settingsOf } from "../core/parts.js"
import { defaultOf, shows } from "../core/parts/define.js"
import { visibleSettings } from './parts/PartFace.jsx'
import { isFixed } from '../core/board/presets.js'
import { useElementSize } from 'kernel/view'

import { portNotes } from "../core/board/card-ports.js"
import { traySize } from "../core/board/card-size.js"
import { fixedTray } from '../core/course.js'
import { trayDisplay, trayGroups } from "../core/trays.js"

import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useWideTextCards } from './board/useWideTextCards.js'
import { blockPreset, blocksOf, createBlock, editBlock, withNewSlots, phoneBlockBoard, blockOfPart } from "../core/board/blocks.js"
import CanvasEditor from "./board/CanvasEditor.jsx"
import Notice from "./board/Notice.jsx"
import { usePackaging } from "./board/usePackaging.js"
import PartSelection from "./board/PartSelection.jsx"
import Palette from "./board/Palette.jsx"
import PartSlot, { PartsList } from './board/PartSlot.jsx'
import PartActions from "./board/PartActions.jsx"
import SlotBoard from "./board/SlotBoard.jsx"
import Tray from "./board/Tray.jsx"
import TerminalInfo from "./board/TerminalInfo.jsx"
import { canRemoveCard, editNodeSettings, isPart, placement, spotIn } from "../core/board/model.js"
import { frameId, frameTree, isOpenRegion, regionsOf } from "../core/board/regions.js"
import { lockedCards } from "../core/board/presets.js"
import { useSlotEditing } from "./board/useSlotEditing.js"
import { useCircuitEdits } from "./board/useCircuitEdits.js"
import { InsideBoard, PackedDetail, insideOf } from "./board/Inside.jsx"
import PartDetailSheet from './board/PartDetailSheet.jsx'
import { WORDS } from './words.js'

import { L } from "kernel/view"
import { tr } from 'kernel/words'

import { PhonePage } from 'kernel/view'

import { Dock, RunDock } from 'kernel/view'

import { Markup, Sheet } from 'kernel/view'

import { TestTabs } from 'kernel/view'

import { useEdit } from 'kernel/view'

import { PickMark } from 'kernel/view'

import { usePlayback } from 'kernel/view'

import { checkAction, useCheckOnce } from 'kernel/view'

import { useRunHistory } from "./useLevelRuns.js"
import { Workbench, TestStatus } from 'kernel/view'
import { definedFaces } from "./parts/faces.jsx"

// A circuit level, the same in every game (games/design/README.md 6.3): the board the player wires on the shared editor
// (a desktop's canvas, a phone's slot board), the parts to place (palette, tray), the level's saved boards (the
// editor's corner), the tests and how they stand, the run (step, pause, go on, skip to the end) with the run bar, the
// last run kept on the board while the level is open, passing and failing, the brief with its hints, and the packed
// parts on the board: each opens, read only, to show the board it runs, with what every card on it gives at the step
// shown, so a run can be followed into it (circuit/Inside.jsx). A domain's level screen brings only what is its own:
//
//   const board = useLevelBoard(screen, { open, fresh })    the board the level opens on, and clearing
//   const run = useLevelRun(screen, board, { tests, steps | judge, … })    how it runs and is judged
//   return <CircuitLevel screen={screen} board={board} run={run} parts={…} view={…} card={…} results={…} … />
//
// what a card shows of the board's values (`card`, each face given (node, ctx), ctx = { view, board, path, readOnly }:
// the level's board, or the board inside a packed part), what the results show (a test board, a waveform, a step
// log), its part catalogue (`items`) and its own panels (in the brief, under the board, in a part's sheet).

/**
 * The board of a circuit level. open(saved) → the board the level opens on (a saved one that still fits, an upgrade
 * from the board a part runs, a board carried from the level before…); fresh() → its start (clearing goes back to it).
 * Returns { circuit, change(next, { keep }), clear(), version }: a change with `keep` (a card moved, a packed part
 * unfolded, a view switched) is saved but changes nothing the board computes, so a run on it stands; `version` counts
 * the changes that do. Clearing is there while the board holds a part the level did not lock, or while
 * `clearable(circuit)` says it would take something else away.
 */
export function useLevelBoard(screen, { open, fresh, clearable }) {
  const [state, setState] = useState(() => ({ circuit: open(screen.saved), version: 0 }))
  const change = (next, { keep = false } = {}) => {
    setState((s) => ({ circuit: next, version: keep ? s.version : s.version + 1 }))
    screen.save(next)
  }
  return { circuit: state.circuit, version: state.version, change, clear: () => change(fresh()), clearable }
}

/**
 * How a circuit level runs and is judged: either step by step (`steps`, usePlayback.jsx) or in one go (`judge`,
 * useCheckOnce.js); either way the last run stands on the board until it changes, and the level opens on it again.
 *
 *   tests     [{ label, hidden?, sample? }] the tests shown (a hidden test is listed once the level is solved; a sample,
 *             after the tests, is a larger picture the board also runs on, never judged; judge levels only)
 *   steps     { of(k) → test k's steps, check(k) → why test k is wrong or '', final? → why the whole run fails }
 *   judge()   → { pass, results: [{ pass, reason }] }: every test checked at once
 *   hidden    { count, failed, words: { note, failed(n) } } hidden tests run with every run and
 *             only say how many fail
 *   result()  the optional completion result recorded on a pass
 *   signature the judged work and its resolved dependencies, unchanged by presentation edits
 *   onSolve?  instead of passing the level when every test passes (another stage follows, the board must still be made
 *             a part…); onFail?(run) when a stepped run stops short; guard?() → true when a run may not start yet
 *   at        the test a level opens on
 */
export function useLevelRun(screen, board, { tests, prepare, steps = null, judge = null, hidden = null, result, signature, onSolve, onFail, guard, at: first }) {
  const [at, setAt] = useState(null)
  const history = useRunHistory(screen, board.circuit, signature)
  const revision = useMemo(() => ({ version: board.version, signature }), [board.version, signature])
  const failureAt = (verdict) => {
    const found = verdict?.results.findIndex((result, k) => k < tests.length && !tests[k].sample && !result.pass) ?? -1
    return found < 0 ? first ?? 0 : found
  }
  const solve = (s) => (onSolve ? onSolve(s) : screen.solve(s))
  const hiddenFails = () => hidden?.failed ?? 0
  const missed = (n) => (n ? hidden.words.failed(n) : '')
  const playback = usePlayback({
    prepare,
    count: tests.length,
    stepsOf: (k) => (steps ? steps.of(k) : []),
    check: (k) => steps?.check(k) ?? '',
    final: () => steps?.final || missed(hiddenFails()),
    onSolve: () => solve(result?.()),
    onFail: last => { cue('miss'); onFail?.(last) },
    onTest: (k, restored) => { if (!restored || first === undefined) setAt(k) },
    board: revision,
    kept: steps ? history.lastRun : undefined,
    onKeep: steps ? history.keepRun : undefined,
  })
  const judged = () => {
    const v = judge()
    return { ...v, hiddenFailed: v.pass ? hiddenFails() : 0 }
  }
  const { verdict, check, reset } = useCheckOnce(steps ? {} : history, judged, (v) => {
    if (v.pass && !v.hiddenFailed) solve(result?.())
    else { cue('miss'); if (!v.pass) setAt(failureAt(v)) }
  })
  // A change to what the board computes drops the verdict on it.
  const previous = useRef(revision)
  useLayoutEffect(() => {
    if (previous.current === revision) return
    previous.current = revision
    if (!steps) reset()
  }, [revision])
  const states = steps ? playback.states : tests.map((t, k) => {
    const result = verdict?.results[k]
    return !t.sample && result ? (result.pass ? 'pass' : 'fail') : null
  })
  const passed = steps ? playback.passed : Boolean(verdict?.pass && !verdict.hiddenFailed)
  const live = Boolean(playback.run && !playback.run.over)
  const shownAt = Math.min(at ?? first ?? failureAt(verdict), tests.length - 1)
  const failedHidden = steps
    ? (playback.run?.final && !steps.final ? hiddenFails() : 0)
    : verdict?.hiddenFailed ?? 0
  return {
    tests,
    first,
    revision,
    stepped: Boolean(steps),
    at: shownAt,
    select: setAt,
    states,
    passed,
    /** The stepped run (usePlayback's), or null; the verdict of a check in one go, or null. */
    run: steps ? playback.run : null,
    verdict: steps ? null : verdict,
    playback,
    /** How test `at` stands after the last run or check: { pass, reason } or undefined. */
    result: steps ? playback.run?.results[shownAt] : verdict?.results[shownAt],
    /** Whether the last run or check is over (or none was made): its verdict stands. */
    over: steps ? Boolean(playback.run?.over) : Boolean(verdict),
    hidden: hidden?.count ? { count: hidden.count, failed: failedHidden, note: failedHidden ? missed(failedHidden) : hidden.words.note } : null,
    /** The run bar's buttons, given the big button's labels (RunDock). */
    dock: ({ go, done }) => {
      if (!steps) return { go: checkAction(() => { if (!guard?.()) check() }, verdict && passed, go, done) }
      const d = playback.dock({ go, done })
      if (!guard) return d
      const guarded = (f) => () => (live || !guard() ? f() : null)
      return { controls: d.controls.map((c) => (c.key === 'step' ? { ...c, onClick: guarded(c.onClick) } : c)), go: { ...d.go, onClick: guarded(d.go.onClick) } }
    },
  }
}

const nothing = { values: new Map(), errors: new Map() }

/**
 * The level on the screen: a desktop's workbench or a phone's page (Workbench.jsx, Layout.jsx PhonePage).
 *
 *   screen          the level screen's props (GameShell)          board, run    useLevelBoard, useLevelRun
 *   parts           the editor's description of the cards (circuit/model.js)
 *   defined         the parts a game defines as data (games/design/README.md 6.8, parts/faces.jsx): { of(type) → the part
 *                   resolved or null, defaults(type), ops, value(node, ctx, output, face), widgets?, allowed?(type, key) };
 *                   their cards, tiles, details, settings and new nodes are the kernel's, `parts` and `card` only the
 *                   domain's other nodes'
 *   items, folded   the parts to place [{ type, label, desc, icon, family, packed?, fresh?, tag? }] and those folded away
 *   types           all types that blueprints may place, including models grouped in the tray
 *   trayNames       the selected trays when the editor has its own selection (the workshop)
 *   trayControl     a control at the start of the tray or palette
 *   trayParts       the fixed tray's faces when the task or player can change the faces of its playable parts
 *   trayPanel?({ shown, groups, place })   a screen's own panel for the parts folded away, in place of the kit's
 *                   list: `groups` the folded parts by the tray menu each belongs to ([{ key, label, items }]), `shown`
 *                   the parts to list before them (an empty slot's sheet lists the shown ones; 「更多」 none)
 *   create?(graph, type, { slot, region }) → { graph, id }   a new card (default: `defaults(type)` its settings, in a free spot)
 *   view            what the board shows now: { values, errors } (the default wire state reads it); a stepped run's
 *                   also holds `played` = { run, upTo }, the run and the last trace entry played
 *   card            the faces of a card, each (node, ctx): body, head, caption, cardClass, outNote (node, key, ctx),
 *                   wireState (wire, ctx), regionNote / resultNote (node, region, ctx); on a phone thumb, tileExtra,
 *                   sinkBody, sinkClass, nodeClass, phoneRegionLabel (node, index); configurable (node, ctx) whether a
 *                   card the domain draws itself holds something the player can set (a phone card then carries a pen)
 *   tileSettings    show configuration summaries on phone tiles (the details always show the settings)
 *   canvas          more for the editor: height, corner, minFit, followStep (default true)
 *   brief           the task board's content (Layout.jsx Brief), or the workshop shelf
 *   results, resultsTitle, resultsAside   what a run gives (the strip on a desktop, below the board on a phone)
 *   resultsFitRef    natural-height result content to measure for automatic desktop sizing
 *   aboveDock        content above the desktop run controls
 *   above           on a phone, over the board
 *   below           on a phone, under the board (what a run shows as it goes, the level's own panels)
 *   describe(node, ctx), sheet(node, ctx)   a card's detail content: description and body (default: card.body)
 *   details         offer the same detail sheet from desktop card headers
 *   addSheet?({ at, region, place, close })   the sheet for an empty slot (default: the parts, each with what it does)
 *   packed          { open(node, board) → { circuit, parts, … } the board a packed part runs (null: not one),
 *                     edit(node, board) go to the level that builds it, trace() → { trace, upTo?, step? } the traced
 *                     evaluation the board shows now (engine/circuit.js ctx.trace), or null }
 *   words           { go, done } the run button     meta, pad   the run bar's line; an element in its place (a keypad;
 *                   null: the board is not run)
 *   tabs            false: the tests are picked in the results, not in tabs
 *   scope           names the board for undo (a level's stage; default the level)
 */
export default function CircuitLevel({ screen, board, run, packaging, monitorControl, stages = null, parts, trayNames, trayControl, trayActions = [], trayParts, trayPanel = null, defined = null, items = [], folded = [], types, create, defaults = () => ({}), view = nothing, card: faces = {}, canvas = {}, brief, taskNav, results, resultsFitRef, resultsTitle, resultsAside, aboveDock, above, below, describe, sheet, terminalDetail, terminalTitle, details = false, addSheet, packed, words, meta, pad, keypad, tabs = true, tileSettings = true, scope, className = '', rootRef, onCardOrder }) {
  const { game, level, phone } = screen
  const stored = board.circuit
  const ownRoot = useRef(null)
  const root = rootRef ?? ownRoot
  const edit = useEdit()
  const [target, setTarget] = useState(null) // the frame region a new card goes into (desktop)
  const [detail, setDetail] = useState(null)
  const [settingError, setSettingError] = useState(null)
  const circuit = useMemo(() => {
    const opening = blockPreset(stored, stages?.stages ?? [], parts)
    return phone ? opening : withNewSlots(opening, parts)
  }, [stored, stages, parts, phone])
  const { change, history } = useCircuitEdits(stored, board.change, `${scope ?? level.id}:${board.key ?? ''}`)
  const displayedBoard = { ...board, circuit, change }
  const setNode = (node, params) => {
    const next = editNodeSettings(circuit, parts, node.id, params)
    setSettingError(next.reason ? { id: node.id, reason: next.reason, stored } : null)
    if (next.graph && next.graph !== circuit) change(next.graph)
  }
  const settingNote = (node) => settingError?.stored === stored && settingError.id === node.id
    ? <p className="pf-check" role="status">{L(settingError.reason)}</p>
    : null
  const own = { wireState: (wire, ctx) => (ctx.view?.values.get(wire.from) !== undefined ? 'live' : 'dead'), ...faces }
  const card = defined ? definedFaces(own, { defined, change: setNode, phone, tileSettings }) : own
  const isDefined = (node) => Boolean(defined?.of(node.type))
  const detailOf = (node, c) => {
    const content = isDefined(node) ? card.detail(node, c) : (sheet ?? card.body)?.(node, c)
    const note = !c.readOnly && settingNote(node)
    return note ? <>{content}{note}</> : content
  }

  const describeOf = (node, c) => {
    const text = !isDefined(node) && describe?.(node, c)
    return text ? <p className="cl-desc"><Markup text={text} /></p> : null
  }
  // Packed parts: what each one runs, and what every card inside it gives at the step shown.
  const top = { circuit, parts, level: level.source, top: true }
  const inside = packed ? insideOf({ top, ...packed, card, describe: describeOf, sheet: detailOf }) : null
  const isPacked = (node, at) => Boolean(inside?.is(node, at))
  const ctx = { view, board: top, path: [], readOnly: false, setParams: setNode }
  const step = packed?.trace?.()?.step
  const blockItems = blocksOf(circuit, parts)
  const active = step?.path?.[0] ?? step?.id
  const followStep = canvas.followStep !== false
  let lit = active
  if (!followStep && active) {
    const tree = frameTree(circuit.nodes)
    lit = tree.ancestors(tree.node(active)?.in)?.map(frameId).find((id) => tree.node(id)?.fold) ?? active
  }
  const stepClass = !followStep && step ? (step.error || step.value?.error ? 'is-step is-step-fail' : 'is-step') : ''
  const playbackClass = (base) => (node, context) => [base?.(node, context), node.id === lit && stepClass].filter(Boolean).join(' ')
  const desktopClass = playbackClass(card.cardClass)
  const blockView = { items: followStep ? blockItems.map((b) => b.view === 'hidden' && b.nodes.includes(active) ? { ...b, view: b.lastView ?? 'ports' } : b) : blockItems,
    active, followStep, stepClass,
    activeBlock: !followStep && active ? blockOfPart({ nodes: circuit.nodes, blocks: blockItems }, active) : null,
    // The report can still change the workbench height when playback finishes.
    keepView: !followStep && Boolean(run.run),
    initial: stored.blocks === undefined,
    unplaced: stored.nodes.filter(n=>!n.in&&isPart(parts,n)&&!Number.isInteger(n.slot)).map(n=>n.id),
    ...blockActions(circuit, parts, change),
  }

  const all = [...items, ...folded]
  const source = level.source ?? level
  const display = trayDisplay(game.course?.trays ?? {}, trayNames ?? game.course?.tray(source) ?? [], items, folded, game.course?.partOf)
  const trayItems = [...trayActions, ...display.items]
  const foldedPanel = trayPanel && folded.length > 0
    ? (place, shown = []) => trayPanel({ shown, groups: trayGroups(game.course?.trays ?? {}, trayNames ?? game.course?.tray(source) ?? [], folded, game.course?.partOf), place })
    : null
  const terminalBody = (node, graph, close) => terminalDetail
    ? terminalDetail(node, { graph, change, close })
    : <TerminalInfo node={node} parts={parts} />
  const partDefaults = (type) => defined?.of(type) ? defined.defaults(type) : defaults(type)
  const make = create ?? ((graph, type, { slot, region } = {}) => {
    const taken = new Set(graph.nodes.map((n) => n.id))
    let k = 1
    while (taken.has(`${type}${k}`)) k += 1
    const id = `${type}${k}`
    const xs = (role) => graph.nodes.filter((n) => !n.in && parts.role(n) === role && Number.isFinite(n.x)).map((n) => n.x)
    const [x, y] = spotIn(graph, region ?? null, Math.min(...xs('sink')), Math.max(...xs('source')))
    return { id, graph: { ...graph, nodes: [...graph.nodes, { id, type, params: partDefaults(type), x, y, ...(slot !== undefined ? { slot } : {}), ...(region ? { in: region } : {}) }] } }
  })
  // A new card goes into the region chosen last, while its frame is there and open.
  const into = isOpenRegion(circuit, parts, target) ? target : null
  // The card a tray click just made: the canvas sets it in the first room along the rows (an undone removal is not one).
  const [placing, setPlacing] = useState(null)
  const add = (type, drop) => {
    const made = make(circuit, type, { region: drop ? drop.region : into })
    if (made.id) setPlacing({ id: made.id, drop })
    change(withNewSlots(made.graph, parts))
  }
  const protectedIds = lockedCards(circuit)
  const onClear = circuit.nodes.some((n) => canRemoveCard(parts, n, protectedIds)) || board.clearable?.(circuit) ? board.clear : null

  const locked = Boolean(run.run && !run.run.over)
  const packing = usePackaging({ service: packaging, graph: circuit, stored, parts, locked, change })
  const activity = partActivity(wireEdges(circuit.wires), {
    running: locked,
    active: lit,
    passed: run.passed,
    errorAt: (id) => (settingError?.stored === stored && settingError.id === id) ||
      ((locked || run.over) && (view?.errors?.has?.(id) || (id === lit && (step?.error || step?.value?.error)))),
  })
  const Controls = keypad ? Dock : RunDock
  const dock = pad !== undefined ? pad : <Controls pad={keypad} meta={meta} {...run.dock(words ?? { go: L(WORDS.run), done: L(WORDS.passed) })} />
  const testTabs = tabs ? <TestTabs tests={run.tests} states={run.states} index={run.at} first={run.first} onSelect={run.select} phone={phone} />
    : results && run.tests.length > 1 && <MonitorStepper count={run.tests.length} current={run.at}
      choose={run.select} disabled={locked} previous={L({zh:'上一组',en:'Previous case'})} next={L({zh:'下一组',en:'Next case'})} />

  if (phone) {
    const cards = (trayNames === undefined && game.course ? fixedTray(game.course, source) : types ?? [])
      .filter((type) => game.isCircuitPart(type))
    const size = traySize(cards, trayParts ?? parts, partDefaults)
    const phoneCard = {
      ...card,
      nodeClass: playbackClass(card.nodeClass),
      activity,
      tileExtra: (node, ...args) => (tileSettings || isDefined(node) ? card.tileExtra?.(node, ...args) : undefined),
    }
    const needsSetting = (node) => {
      const def = defined?.of(node.type)
      const params = node.params ?? {}
      return Boolean(def && settingsOf(def).some((setting) => {
        const value = params[setting.key] ?? defaultOf(setting)
        return (value == null || value === '') && !setting.optional && shows(setting, def, params, defined.ops)
      }))
    }
    // A card is editable when a setting it shows is the player's to change: not fixed, and a choice among more than one.
    const choosesOne = (setting) => setting.control === 'select' || setting.control === 'buttons' || (setting.control === 'list' && setting.single)
    const configuration = (node) => {
      const def = defined?.of(node.type)
      if (!def) return card.configurable?.(node, ctx) ? {} : null
      const settings = visibleSettings(def, node.params ?? {}, defined, node, ctx).filter(([setting]) => {
        if (setting.fixed || isFixed(node, setting.key)) return false
        if (!choosesOne(setting) || !setting.options) return true
        const allowed = defined.allowed?.(def.type, setting.key)
        return setting.options.filter((option) => option.value !== undefined && (!allowed || allowed.includes(option.value))).length > 1
      })
      if (!settings.length) return null
      // A configured input is public even if this level hides results until submission.
      const summary = defined.controls?.summary?.(settings.map(([setting]) => ({
        setting, value: node.params?.[setting.key] ?? defaultOf(setting),
      })))
      return { summary, idle: ctx.view?.idle }
    }
    return (
      <PhoneLevel key={level.id + "/" + (board.key ?? "")} {...{ locked, packing, monitorControl, blocks: blockView, configuration, screen, board: displayedBoard, parts, ctx, card: phoneCard, needsSetting, inside, all, shown: items, foldedPanel, trayItems, terminalBody, terminalTitle, trayFolded: display.folded, trayControl, types, make, describeOf, sheet: detailOf, addSheet, size, above, below, results: (resultsTitle || resultsAside) && results ? <><header className="wb-pane-head"><span>{resultsTitle}</span>{resultsAside}</header>{results}</> : results, onClear, root, history, className, onCardOrder }} brief={brief} taskNav={taskNav} tests={testTabs} dock={dock} />
    )
  }
  const detailNode = circuit.nodes.find((node) => node.id === detail)
  return <>
    <Workbench bottomTools
      rootRef={root}
      className={`cl-level ${className}`}
      brief={brief}
      taskNav={taskNav}
      tools={(trayControl || trayItems.length > 0 || all.length > 0 || edit) && <>{(trayControl || trayItems.length > 0 || all.length > 0) && <Palette locked={locked} compact start={trayControl} items={trayItems} folded={display.folded} onAdd={add} panel={foldedPanel} />}<PickMark at="adds" scope="level" label={catalogText("带来的元件")} /></>}
      stage={
        <div className="cl-stage">
          <div className="cl-board" inert={locked}>
            <CanvasEditor
              packing={packing}
              blocks={blockView}
              key={`${level.id}:${board.key ?? ''}`}
              history={history}
              graph={circuit}
              activity={activity}
              onCardOrder={onCardOrder}
              onChange={change}
              parts={parts}
              height={canvas.height}
              minFit={canvas.minFit}
              corner={canvas.corner}
              body={(node) => <>{card.body?.(node, ctx)}{detail !== node.id && settingNote(node)}</>}
              head={card.head && ((node) => card.head(node, ctx))}
              caption={card.caption && ((node) => card.caption(node, ctx))}
              cardClass={(node) => desktopClass(node, ctx)}
              wireState={(wire) => card.wireState(wire, ctx)}
              {...portNotes(card, ctx)}
              onTarget={setTarget}
              placing={placing}
              onTrayDrop={add}
              vacant={all.length ? at => <PartSlot items={trayItems} folded={display.folded} panel={foldedPanel}
                vacancy={at} place={type=>add(type, {at,region:null})} /> : null}
              inspect={(node) => (details || isDefined(node) || !isPart(parts, node) || isPacked(node, top) || describe) ? () => setDetail(node.id) : null}
              onClear={onClear}
              types={types}
            />
          </div>
        </div>
      }
      tests={testTabs}
      status={run.tests.length > 0 && <TestStatus states={run.states.filter((_, k) => !run.tests[k].sample)} hidden={run.hidden} />}
      results={results}
      resultsFitRef={resultsFitRef}
      resultsTitle={resultsTitle}
      resultsAside={resultsAside}
      aboveDock={aboveDock}
      dock={dock}
    />
    {packing?.prompt}
    {detailNode && (isPacked(detailNode, top)
      ? <PackedDetail inside={inside} node={detailNode} at={top} path={[detailNode.id]} onClose={() => setDetail(null)}>{describeOf(detailNode, ctx)}{detailOf(detailNode, ctx)}</PackedDetail>
      : <PartDetailSheet parts={parts} node={detailNode} title={(!isPart(parts, detailNode) && terminalTitle?.(detailNode)) || String(L(parts.label(detailNode)))} onClose={() => setDetail(null)}><div className="cl-sheet">{describeOf(detailNode, ctx)}{detailOf(detailNode, ctx)}{!isPart(parts, detailNode) && terminalBody(detailNode, circuit, () => setDetail(null))}</div></PartDetailSheet>)}
  </>
}

function blockActions(circuit, parts, change) {
  const edit = (id, patch) => change(editBlock(circuit, parts, id, patch), { keep: true })
  return {
    edit,
    create: (nodes) => change(createBlock(circuit, parts, nodes), { keep: true }),
    open: (id) => {
      const block = blocksOf(circuit, parts).find((item) => item.id === id)
      if (block?.view === 'hidden') edit(id, { view: block.lastView ?? 'ports' })
    },
  }
}

// The level on a phone: the shared free-placement field, a pinned test monitor, tray and run
// bar; a sheet for a card (what it is, its settings and value, the board inside a packed part, move and delete) and
// for an open spot.
function PhoneLevel({ locked, packing, monitorControl, blocks, configuration, screen, board, parts: givenParts, ctx, card, needsSetting, inside, all, shown, foldedPanel, trayItems, trayFolded, trayControl, terminalBody, terminalTitle, types, make, describeOf, sheet: sheetBody, addSheet, size, above, below, results, onClear, root, history, className, brief, taskNav, tests, dock, onCardOrder }) {
  const { circuit: sourceCircuit, change } = board
  const boardRef = useRef(null)
  const availableWidth = useElementSize(boardRef)?.width || Infinity
  const wideTextCards = useWideTextCards(boardRef)
  const geometry = { ...givenParts, availableWidth, traySize: size }
  const parts = { ...geometry, wideTextCards }
  const circuit = useMemo(() => phoneBlockBoard(withNewSlots(sourceCircuit, geometry), parts), [sourceCircuit, geometry, parts])
  const [sheet, setSheet] = useState(null) // { node } or { region, point }
  const [partitionHint, setPartitionHint] = useState(null)
  const scroller = useRef(null)
  const editing = useSlotEditing({
    graph: circuit,
    locked,
    onChange: change,
    parts,
    create: (graph, type, region) => make(graph, type, { region }),
    label: parts.label,
    openNode: (id) => setSheet({ node: id }),
    openSlot: (region, point) => all.length > 0 && setSheet({ region, point }),
    root,
    scroller,
    history,
  })
  useLayoutEffect(() => { onCardOrder?.(editing.order) }, [onCardOrder, editing.order])
  const close = () => setSheet(null)
  const node = sheet?.node && circuit.nodes.find((n) => n.id === sheet.node)
  const role = node && parts.role(node)
  const removable = editing.canRemove(node)
  const packedHere = node && inside?.is(node, ctx.board)
  const edit = packedHere && inside.edit(node, ctx.board)
  const desc = node && describeOf(node, ctx)
  const body = node && sheetBody(node, ctx)
  const terminal = node && role !== 'part' && terminalBody(node, circuit, close)
  let resize
  if (node && regionsOf(parts, node).length) {
    const { cols, span } = placement(circuit, parts, node.in ?? null)
    const width = span.get(node.id)?.[0]
    if (width && cols > 1) {
      const next = width === cols ? 1 : width + 1
      resize = {
        label: next === cols ? tr("展开到整行") : tr("改为占 {next} 格", {next, value: next === 1 ? 'slot' : 'slots'}),
        run: () => { editing.resizeFrame(node.id, next === cols ? undefined : next); close() },
      }
    }
  }
  const place = (type) => { editing.place(type, sheet.region, sheet.point); close() }
  // Do not let a previous placement or wiring prompt crowd the verification result.
  const onShowResults = () => {
    editing.say(null)
    packing?.cancel?.()
    editing.unpick()
  }
  const feedback = <>
    {(packing?.ids || editing.selection) && <PartSelection packing={packing} id={editing.moving} {...editing.selection} />}
    {packing?.prompt}
    <Notice editing={editing} prompt={partitionHint} />
  </>
  return (
    <PhonePage monitorControl={monitorControl} onShowResults={onShowResults} feedback={feedback} rootRef={root} scrollRef={scroller} className={`cl-phone ${className}`} brief={brief} taskNav={taskNav} tests={tests} tools={(trayControl || trayItems.length || trayFolded?.length) ? <Tray locked={locked} start={trayControl} items={trayItems} folded={trayFolded} onPick={type => editing.place(type)} panel={foldedPanel} /> : null} results={results} dock={dock}>
      {above}
      <SlotBoard
        packing={packing}
        boardRef={boardRef}
        direct={!all.length && !circuit.nodes.some(node => isPart(parts, node))}
        blocks={{ ...blocks, ...blockActions(circuit, parts, change) }}
        onPartitionHint={setPartitionHint}
        graph={circuit}
        parts={parts}
        nameOf={editing.nameOf}
        thumb={card.thumb && ((n) => card.thumb(n, ctx))}
        tileExtra={card.tileExtra && ((n) => card.tileExtra(n, ctx))}
        sinkBody={(n) => (card.sinkBody ?? card.body)?.(n, ctx)}
        sinkClass={card.sinkClass && ((n) => card.sinkClass(n, ctx))}
        activity={card.activity}
        nodeClass={card.nodeClass && ((n) => card.nodeClass(n, ctx))}
        regionLabel={card.phoneRegionLabel}
        needsSetting={needsSetting}
        configuration={configuration}
        {...portNotes(card, ctx)}
        locked={locked}
        cancel={editing.unpick}
        order={editing.order}
        picking={editing.picking}
        moving={editing.moving}
        canLand={editing.canLand}
        onPort={editing.onPort}
        onNode={editing.onNode}
        onSlot={editing.onSlot}
        onNudge={editing.nudge}
        history={editing.history}
        onClear={onClear}
        onChange={change}
        types={types}
      />
      {below}
      {node && (desc || body || terminal || packedHere || removable || resize) && (
        <PartDetailSheet parts={parts} node={node} title={(role !== 'part' && terminalTitle?.(node)) || editing.nameOf(node)} onClose={close} footer={(packedHere || role === 'part' || removable) && <PartActions resize={resize} onEdit={edit ? () => { close(); edit() } : null} onMove={role === 'part' ? () => { editing.startMove(node.id); close() } : null} onRemove={removable ? () => { editing.remove(node.id); close() } : null} />}>
          <div className="cl-sheet">
            {desc}
            {body}
            {terminal}
            {packedHere && <InsideBoard inside={inside} path={[node.id]} folded />}
          </div>
        </PartDetailSheet>
      )}
      {sheet?.point && (addSheet ? addSheet({ at: sheet.point, region: sheet.region, place, close }) : (
        <Sheet title={L({ zh: '全部元件', en: 'All parts' })} className="cell-catalog" onClose={close}>
          <PartsList all={all} visible={shown} add={place} panel={foldedPanel}/>
        </Sheet>
      ))}
    </PhonePage>
  )
}
