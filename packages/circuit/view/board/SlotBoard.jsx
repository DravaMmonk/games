import { T as catalogText } from 'kernel/words'
import BoardLabel from './BoardLabel.jsx'
import { usePlainProse } from 'kernel/view'
import { sourceOf, srcNode } from "../../core/wire-source.js"
import { Fragment, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { Group, EyeOff, Pencil, Plus, Redo2, Spline, Undo2, Waypoints } from 'lucide-react'
import { blockRows, rowMembers } from "../../core/board/blocks.js"
import { foldedPartsOf } from "../../core/board/folding.js"
import BlockHeader from "./BlockHeader.jsx"
import { WORDS } from '../words.js'

import { useSetting } from 'kernel/view'

import { labelledConnections, sourceLabel, blockOwners, wireKey } from "../../core/board/connections.js"
import { ClearButton } from 'kernel/view'
import SaveSlots from "./SaveSlots.jsx"
import { useElementSize } from 'kernel/view'

import { Show } from 'kernel/view'

import { cardView } from 'kernel/view'

import { cardPorts, namesPorts } from "../../core/board/card-ports.js"
import { cardHeight } from "../../core/board/card-size.js"
import { slotMetrics } from "../../core/board/slot-metrics.js"
import { slotPortAt } from "../../core/board/slot-ports.js"
import { L } from "kernel/view"
import { tr } from 'kernel/words'

import Glyph from "./Glyph.jsx"
import { feeding, inPort, layout, outPort, parsePort, placement } from "../../core/board/model.js"
import { regionAddress } from "../../core/board/regions.js"
import { cardAt } from '../drag.js'
import { appearanceAt, DEFAULT_WIRE_PATTERN, wireMarkup, wirePattern } from './wire-appearance.js'


// The phone circuit board, the same in every game: the sources on top, parts in a grid of slots that
// keep their place, the sinks at the bottom. A block's inputs are dots on its top edge and its output a dot on its
// bottom edge; wires run between the dots. What a block shows (its value, a picture) is the game's (`thumb`).

/**
 * Wires from each output dot down (or round) to the input dot it feeds; `live` is a wire being dragged. The board's
 * `data-wires` says which wires show: all of them, all but the sources' ('parts'), or none; a picked dot's own block
 * (`data-picked`) still shows its wires either way.
 */
export function drawWires(el, graph, parts, live) {
  const svg = el.querySelector('.pb-wires')
  if (!svg) return
  const mode = el.dataset.wires ?? 'all'
  const tagged = new Set(JSON.parse(el.dataset.labelled ?? '[]'))
  const picked = el.dataset.picked ? srcNode(parsePort(el.dataset.picked).id) : null
  const isSource = (id) => parts.role(graph.nodes.find((n) => n.id === id) ?? {}) === 'source'
  const shown = (w) => mode === 'all' || srcNode(w.from) === picked || w.to === picked || (mode === 'parts' && !isSource(srcNode(w.from)))
  const origin = el.getBoundingClientRect()
  const at = (p) => {
    const dot = el.querySelector(`[data-p="${CSS.escape(p)}"]`)
    if (!dot) return null
    const box = dot.getBoundingClientRect()
    return [box.left + box.width / 2 - origin.left, box.top + box.height / 2 - origin.top]
  }
  const middle = el.clientWidth / 2
  const f = (n) => n.toFixed(1)
  const curve = ([ax, ay], [bx, by]) => {
    const drop = Math.max(28, Math.abs(by - ay) / 2)
    // A wire that has to climb loops out sideways instead of cutting through the blocks.
    if (by < ay + 10) {
      const side = (bx >= ax ? 1 : -1) * 70
      return `M${f(ax)},${f(ay)} C${f(ax + side)},${f(ay + drop)} ${f(bx + side)},${f(by - drop)} ${f(bx)},${f(by)}`
    }
    // A wire that runs down past a whole row turns toward the middle of the board at once, so it is clear of the
    // short wire to the block just below and never reads as passing through that block's input.
    if (by - ay > 150) {
      const side = (ax < middle ? 1 : -1) * 96
      const back = Math.abs(bx - ax) < 30 ? side : 0
      return `M${f(ax)},${f(ay)} C${f(ax + side)},${f(ay + 30)} ${f(bx + back)},${f(by - drop)} ${f(bx)},${f(by)}`
    }
    return `M${f(ax)},${f(ay)} C${f(ax)},${f(ay + drop)} ${f(bx)},${f(by - drop)} ${f(bx)},${f(by)}`
  }
  const nodes = new Map(graph.nodes.map((n) => [n.id, n]))
  const find = (id) => nodes.get(id)
  let markup = ''
  const mask = svg.dataset.portMask
  for (const w of graph.wires) {
    if (!shown(w) || tagged.has(wireKey(w))) continue
    const a = at(outPort(w.from))
    const b = at(inPort(w.to, w.port))
    if (!a || !b) continue
    const d = curve(a, b)
    markup += wireMarkup(d, wirePattern(parts, find, w), { family: parts.family(find(srcNode(w.from)) ?? {}), style: parts.wireStyle?.(w, graph) })
  }
  if (live) {
    const a = at(live.from)
    if (a) {
      const b = [live.x - origin.left, live.y - origin.top]
      const d = live.from.startsWith('o|') ? curve(a, b) : curve(b, a)
      markup += wireMarkup(d, appearanceAt(parts, find, live.from).wire ?? DEFAULT_WIRE_PATTERN, { draft: true, casing: false })
    }
  }
  // Translated parts and the SVG itself must not permanently enlarge the board's scroll extent.
  svg.setAttribute('width', el.clientWidth)
  svg.setAttribute('height', el.clientHeight)
  const holes = [...el.querySelectorAll('[data-port-label]')].map((label) => {
    const { left, top, width, height } = label.getBoundingClientRect()
    return `<rect x="${f(left - origin.left - 2)}" y="${f(top - origin.top - 1)}" width="${f(width + 4)}" height="${f(height + 2)}" fill="black"/>`
  }).join('')
  svg.innerHTML = holes ? `<defs><mask id="${mask}"><rect width="100%" height="100%" fill="white"/>${holes}</mask></defs><g mask="url(#${mask})">${markup}</g>` : markup
}

// Which wires the board shows, the player's choice, remembered in this browser: all, all but the sources', or none.
const WIRE_MODES = [
  { id: 'all', Icon: Spline, label: catalogText("全部接线") },
  { id: 'parts', Icon: Waypoints, label: catalogText("隐藏输入接线") },
  { id: 'none', Icon: EyeOff, label: catalogText("隐藏接线") },
]
const WIRES_KEY = 'kit.wires'
const readMode = () => {
  try {
    const m = window.localStorage.getItem(WIRES_KEY)
    return WIRE_MODES.some((x) => x.id === m) ? m : 'all'
  } catch {
    return 'all'
  }
}

/**
 * @param graph, parts                     the circuit and the game's description of its nodes (model.js)
 * @param nameOf(node)                     a block's name (with its number, for parts)
 * @param thumb(node, size)                what a block shows; sinkBody(node) what a sink shows; tileExtra(node) a line
 *                                         under a part's name (a setting); sinkClass(node) a sink's state
 * @param picking, moving, canLand(p), onPort(p), onNode(id), onSlot(at)    from useSlotEditing
 * @param fixed                            a circuit that is only looked at and tried (a bench in the parts box): just its
 *                                         own blocks, no empty slots to fill
 * @param nodeClass(node)                  extra classes for a block (the selected one, the one a bench is about)
 * @param outNote(node, key)               over each of a block's several outputs (parts.outputs), under its name: what
 *                                         it carries
 * @param history                          undo and redo beside the wire display switch (useSlotEditing's `history`)
 * @param onClear                          clears the board: a button just left of undo and redo, which asks first;
 *                                          without it the button stays, greyed out
 *                                         (the row starts with the switcher between the level's saved boards, SaveSlots)
 * @param onChange(graph), types           a board given these can be read in from text (SaveSlots): the editor's
 *                                         change, and the parts this level offers
 * @param regionLabel(node, index)         a short label before the received value in a multi-region frame
 * @param needsSetting(node)               whether a frame still needs a required setting
 * @param editable(node)                   whether the card holds something the player can set: a pen marks its corner
 * @param regionNote(node, region)         in a frame's region (frames.js), what the value it opens is (or, for a
 *                                         region that opens none, what the frame holds there: the thing a
 *                                         for-any box takes, say);
 *        resultNote(node, region)         by the conclusion port of the region, what the frame gives (its own
 *                                         output, the whole conclusion: A → B for an assumption box), or why not
 *
 * A frame is a block a row wide: its own inputs on top, its output under it, and between them each region, a grid
 * of its own (model.js placement) between two dashed lines: on the top one the dot of the value the region opens (as
 * on the desktop board), on the bottom one the dot its result goes into, with what the frame gives. Where one region
 * ends and the next begins, the two take one row, parted by a solid line. Parts are placed in it, and dragged in and out of it, as on the
 * board.
 */
/** The most outputs a source holds before it takes a row of its own (two rows of four dots, on a phone's half row). */
const WIDE = 8

export default function SlotBoard({ blocks = null, onPartitionHint, canMove = () => true, graph, parts: givenParts, boardRef, nameOf, thumb, tileExtra, sinkBody, sinkClass, picking, moving, canLand, onPort, onNode, onSlot, fixed = false, nodeClass, outNote, history, onClear, onChange, types, regionNote, resultNote, regionLabel, needsSetting, editable }) {
  const plain = usePlainProse()
  const portMask = useId()
  const ownRef = useRef(null)
  const board = boardRef ?? ownRef
  const availableWidth = useElementSize(ownRef)?.width || Infinity
  const parts = boardRef ? givenParts : { ...givenParts, availableWidth }
  const [linkCursor, setLinkCursor] = useState({ from: null, at: -1 })
  const [linkedSource, setLinkedSource] = useState(null)
  const [manualBlocks] = useSetting('manualBlocks')
  const [connectionLabels] = useSetting('connectionLabels')
  const [partitioning,setPartitioning]=useState(false)
  const [startRow,setStartRow]=useState(null)
  const [hoverRow,setHoverRow]=useState(null)
  const groups = blocks?.items ?? []
  const foldedParts = foldedPartsOf(graph, groups)
  const owner = blockOwners(groups)
  const labels = connectionLabels ? labelledConnections(graph, groups, parts, (w) => {
    const a = graph.nodes.find((n) => n.id === srcNode(w.from)), b = graph.nodes.find((n) => n.id === w.to)
    return [[a.x ?? 0, a.y ?? 0], [b.x ?? 0, b.y ?? 0]]
  }) : []
  const jump = (w, id) => {
    setLinkedSource(w.from)
    if (id === w.to) {
      const targets = labels.filter((wire) => wire.from === w.from)
      const index = linkCursor.from === w.from ? (linkCursor.at + 1) % targets.length : 0
      setLinkCursor({ from: w.from, at: index })
      id = targets[index].to
    }
    const stage = owner.get(id)
    if (stage) blocks.open(stage)
    requestAnimationFrame(() => board.current?.querySelector(`[data-part="${CSS.escape(id)}"], [data-terminal="${CSS.escape(id)}"]`)?.scrollIntoView({ block: 'center', behavior: 'smooth' }))
  }
  const tags = (ids) => {
    const incoming = new Set(), outgoing = new Set()
    return <span className="phone-wire-tags">{labels.flatMap((w) => {
      const src = srcNode(w.from), key = wireKey(w), name = sourceLabel(w, graph, parts)
      const out = ids.has(src) && !outgoing.has(w.from), into = ids.has(w.to) && !incoming.has(w.from)
      if (out) outgoing.add(w.from)
      if (into) incoming.add(w.from)
      return [out && <button key={`${key}:out`} type="button" data-wire-tag={key} className={linkedSource === w.from ? 'is-linked' : ''} onClick={(e) => { e.stopPropagation(); jump(w, w.to) }}>{name} →</button>, into && <button key={`${key}:in`} type="button" data-wire-tag={key} className={linkedSource === w.from ? 'is-linked' : ''} onClick={(e) => { e.stopPropagation(); jump(w, src) }}>← {name}</button>].filter(Boolean)
    })}</span>
  }
  // A run never moves the page: the card it is on is marked where it stands (a page that scrolled after the run jumped
  // about under the player on a phone).
  const [wires, setWires] = useState(readMode)
  const mode = WIRE_MODES.find((m) => m.id === wires)
  const next = WIRE_MODES[(WIRE_MODES.indexOf(mode) + 1) % WIRE_MODES.length]
  const cycle = () => {
    setWires(next.id)
    try {
      window.localStorage.setItem(WIRES_KEY, next.id)
    } catch {
      // The choice still holds for this visit.
    }
  }
  const { sources, sinks } = layout(graph, parts)
  const pickRow=(row,placed)=>{
    if(startRow===null){setStartRow(row);setHoverRow(row)}
    else{blocks.create(rowMembers(graph,parts,startRow,row,placed));setStartRow(null);setPartitioning(false)}
  }
  useEffect(()=>{if(!manualBlocks){setPartitioning(false);setStartRow(null)}},[manualBlocks])
  useEffect(()=>{
    onPartitionHint?.(partitioning ? {
      text: L(startRow===null ? WORDS.partitionStart : WORDS.partitionEnd),
      cancel: ()=>{setPartitioning(false);setStartRow(null)},
    } : null)
  },[partitioning,startRow,onPartitionHint])
  // Up to four sinks to a row, the rows as even as they can be: five go 3 + 2, eight 4 + 4.
  const cols = (n) => ({ '--cols': n <= 4 ? n : Math.ceil(n / Math.ceil(n / 4)) })

  // Draw from the committed layout. The drag preview also measures the live port positions.
  useLayoutEffect(() => {
    const el = board.current
    if (!el) return undefined
    const draw = () => drawWires(el, graph, parts)
    draw()
    const observer = new ResizeObserver(draw)
    observer.observe(el)
    document.fonts?.addEventListener('loadingdone', draw)
    return () => {
      observer.disconnect()
      document.fonts?.removeEventListener('loadingdone', draw)
    }
  })

  const dotClass = (p, extra = '') => {
    if (!picking) return extra
    if (p === picking) return `${extra} is-picked`
    return `${extra} ${canLand(p) ? 'is-target' : 'is-dim'}`
  }
  const used = (src) => graph.wires.some((w) => w.from === src)
  // A block's output dot, or (parts.outputs) a row of them, each under its short name and what it carries (outNote).
  // They wrap onto more rows inside the block; more than WIDE of them and the block takes a row of its own.
  // A draft terminal whose ports carry names of their own keeps them inside the card (circuit.css .is-named).
  const named = (node) => namesPorts(parts, node, (label) => String(L(label)))
  const outDots = (node, outputs, folded = false) => {
    if (!outputs.length) return null
    if (outputs.length === 1 && outputs[0].key === null && !named(node)) {
      return <span className="pb-out">{dot(outPort(node.id), tr("{value} 的输出", {value: nameOf(node)}), `is-out ${used(node.id) ? 'is-wired' : ''} ${parts.portClass?.(node, null) ?? ''}`)}</span>
    }
    const name = (o) => (o.glyph ? <em className="is-glyph" title={plain(o.label)} dangerouslySetInnerHTML={{ __html: o.glyph }} /> : <em><BoardLabel label={L(o.short ?? o.label)} /></em>)
    // What each output carries (outNote) is listed first, each under its name; the dots keep one row at the bottom.
    const notes = folded ? [] : outputs.map((o) => [o, outNote?.(node, o.key)]).filter(([, note]) => note)
    return (
      <>
        {notes.length > 0 && (
          <span className="pb-notes">
            {notes.map(([o, note]) => <span key={o.key} className="pb-note">{name(o)}{note}</span>)}
          </span>
        )}
        <span className="pb-out is-many">
          {outputs.map((o) => {
            const src = sourceOf(node.id, o.key)
            return (
              <span key={o.key} className="pb-o">
                {(outputs.length > 1 || named(node)) && name(o)}
                {dot(outPort(src), tr("{value} 的输出 {value2}", {value: nameOf(node), value2: L(o.label)}), `is-out ${used(src) ? 'is-wired' : ''} ${parts.portClass?.(node, null, o.key) ?? ''}`)}
              </span>
            )
          })}
        </span>
      </>
    )
  }
  const shapeOf = (p) => appearanceAt(parts, (id) => graph.nodes.find((node) => node.id === id), p).shape
  const dot = (p, label, extra = '') => (
    <button
      key={p}
      type="button"
      className={`pb-dot ${dotClass(p, extra)}`}
      data-p={p}
      data-port-shape={shapeOf(p)}
      onClick={(event) => {
        event.stopPropagation()
        onPort(p)
      }}
      aria-label={plain(label)}
    >
      <i />
    </button>
  )
  const inputDots = (node, { inputs: ports, regions }) => {
    const labels = !regions.length && cardView(parts.valueView?.(node)).sentence
    return ports.map((port) => {
      const from = graph.nodes.find((n) => n.id === srcNode(feeding(graph, node.id, port)))
      const tag = (node.terminal ? named(node) : ports.length > 1) ? L(parts.portLabel?.(node, port) ?? port) : ''
      // Beside a wired input, where it reads from: a part's number, or a source's name. A wire between two parts
      // stacked in one column is short, so this says what it connects even where the wire is hard to see.
      const source = from && (parts.role(from) === 'source' ? nameOf(from) : nameOf(from).split(' ')[0])
      return (
        <span key={port} className="pb-in">
          {dot(inPort(node.id, port), tr("{value} 的输入{value2}{value3}", {value: nameOf(node), value2: tag ? ` ${tag}` : '', value3: { zh: String(from ? `（读 ${nameOf(from)}，点一下拆掉）` : ''), en: String(from ? ` (reads ${nameOf(from)}; tap to unplug)` : '') }}), `${from ? 'is-in is-wired' : 'is-in is-open'} ${parts.portClass?.(node, port) ?? ''}`)}
          {tag && <em data-port-label={labels || undefined}><BoardLabel label={tag} /></em>}
          {source && <b className="pb-src" data-family={parts.family(from)}><BoardLabel label={source} /></b>}
        </span>
      )
    })
  }
  const activateCard = (event, node) => {
    if (event.target === event.currentTarget && (event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault()
      onNode(node.id)
    }
  }
  const cardInteraction = (node) => ({
    'data-part': node.id,
    'data-drag': !fixed && !partitioning && canMove(node.id) ? true : undefined,
    role: 'button',
    tabIndex: 0,
    'aria-label': plain(nameOf(node)),
    onKeyDown: (event) => activateCard(event, node),
    onClick: (event) => { if (cardAt(event.target) === event.currentTarget) onNode(node.id) },
  })
  const icon = (node) => {
    const i = parts.icon?.(node)
    // A packed part's glyph sits on its solid family chip, as on the desktop card.
    return i ? <i className={`pb-glyph ${parts.packed?.(node) ? 'family-chip' : ''}`}><Glyph icon={i} size={12} strokeWidth={2} /></i> : null
  }

  // A grid of slots: the board's, or a region's inside a frame (`region`, rows of the frame's own grid: placement).
  function grid(region, style) {
    const placed = placement(graph, parts, region, { fixed })
    const { cell, span, cols, free, rows, size } = placed
    const ranges=region===null?blockRows(graph,parts,placed).map(b=>({...b,view:groups.find(g=>g.id===b.id)?.view??b.view})):[]
    const hidden=new Set(ranges.filter(b=>b.view==='hidden').flatMap(b=>Array.from({length:b.end-b.start},(_,k)=>b.start+k)))
    const rowTrack = new Map(), headTrack = new Map(), tracks = []
    const addTrack = () => {
      if (tracks.length) tracks.push('var(--pb-row-gap)')
      tracks.push('auto')
      return tracks.length
    }
    for (let row = 0; row < rows; row++) {
      for (const block of ranges.filter((b) => b.start === row)) headTrack.set(block.id, addTrack())
      if (!hidden.has(row)) rowTrack.set(row, addTrack())
    }
    const at = (slot, [w, h] = [1, 1]) => {
      const row = Math.floor(slot / cols)
      const first = region === null ? rowTrack.get(row) : 2 * row + 1
      const last = region === null ? rowTrack.get(row + h - 1) : first + 2 * (h - 1)
      return { gridRow: `${first} / ${last + 1}`, gridColumn: `${slot % cols + 1} / span ${w}` }
    }
    const selected=(row)=>partitioning&&startRow!==null&&row>=Math.min(startRow,hoverRow??startRow)&&row<=Math.max(startRow,hoverRow??startRow)
    const out=[]
    const reveal=(b,id)=>{blocks.open(b.id);requestAnimationFrame(()=>board.current?.querySelector(`[data-part="${CSS.escape(id)}"]`)?.scrollIntoView({block:'center'}))}
    for(const block of ranges){
      const first=headTrack.get(block.id),last=rowTrack.get(block.end-1)??first
      const lit = block.view === 'hidden' && block.id === blocks?.activeBlock ? blocks.stepClass : ''
      out.push(<div key={`head-${block.id}`} data-block={block.id} data-pick-row={block.start} className={`pb-block-head is-rule ${block.view==='hidden'?'is-hidden':''} ${lit}`} style={{gridRow:first,gridColumn:`1 / span ${cols}`}}>
        <BlockHeader block={block} editable={!fixed} onEdit={(patch)=>blocks.edit(block.id,patch)} />
        {block.view==='hidden'&&<><span className="block-stubs is-input">{block.ins.map(w=><button key={`${w.to}.${w.port}`} className="pb-dot is-in is-wired" data-p={inPort(w.to,w.port)} data-port-shape={shapeOf(inPort(w.to,w.port))} aria-label={plain(nameOf(graph.nodes.find(n=>n.id===w.to)))} onClick={()=>reveal(block,w.to)}><i /></button>)}</span><span className="block-stubs is-output">{[...new Set(block.outs.map(w=>w.from))].map(src=><button key={src} className="pb-dot is-out is-wired" data-p={outPort(src)} data-port-shape={shapeOf(outPort(src))} aria-label={plain(nameOf(graph.nodes.find(n=>n.id===srcNode(src))))} onClick={()=>reveal(block,srcNode(src))}><i /></button>)}</span>{tags(new Set(block.nodes))}</>}
      </div>)
      if(block.view!=='hidden')out.push(<div key={`end-${block.id}`} className="pb-block-end" aria-hidden="true" style={{gridRow:last,gridColumn:`1 / span ${cols}`}} />)
    }
    for(const [id,slot]of cell){
      const row=Math.floor(slot/cols)
      if(region===null&&hidden.has(row))continue
      const node=graph.nodes.find(n=>n.id===id),isFolded=foldedParts.has(id)
      const ports = cardPorts(parts, node)
      if(ports.regions.length){out.push(frameBlock(node,slot,region,at(slot,span.get(id)),ports));continue}
      const extra=!isFolded&&tileExtra?.(node)
      const view = cardView(parts.valueView?.(node))
      const tileHeight = isFolded ? undefined : cardHeight(parts, node)
      out.push(<div key={id} className={`pb-cell ${isFolded?'is-body-folded':''} ${selected(row)?'is-block-selected':''}`} data-slot={slot} data-pick-row={row} data-region={region??''} style={at(slot, span.get(id))}>
        <div className={`pb-tile ${isFolded?'is-body-folded':''} ${parts.packed?.(node)?'is-packed':''} ${nodeClass?.(node)??''} ${moving===id?'is-moving':''}`} data-picture={!isFolded && view.tileHeight ? '' : undefined} data-family={parts.family(node)} style={{ ...parts.cardStyle?.(node), minHeight: tileHeight }} {...cardInteraction(node)}>
          <span className={`pb-ins ${ports.inputs.length>1?'is-many':''}`}>{inputDots(node, ports)}</span>
          <span className="pb-name">{icon(node)}<BoardLabel label={nameOf(node)} /></span>
          {editable?.(node)&&<Pencil className="pb-edit" size={12} aria-hidden="true" />}
          {!isFolded&&<span className="pb-thumb">{thumb?.(node, 84)}</span>}{extra&&<span className="pb-param">{extra}</span>}{outDots(node, ports.outputs, isFolded)}
        </div>{tags(new Set([id]))}
      </div>)
    }
    for(const slot of free){
      const row=Math.floor(slot/cols)
      if(region===null&&hidden.has(row))continue
      out.push(<div key={`slot-${slot}`} className={`pb-cell ${ranges.some(b=>b.view==='ports'&&row>=b.start&&row<b.end)?'is-body-folded':''} ${selected(row)?'is-block-selected':''}`} data-slot={slot} data-pick-row={row} data-region={region??''} style={at(slot)}>{fixed?<div className="pb-cell is-blank" />:<button type="button" className="pb-slot" onClick={()=>onSlot(slot,region)} aria-label={tr('在这一格放置元件')}><Plus size={20} /></button>}</div>)
    }
    return <div className={`pb-grid ${region?'is-region':'is-blocks'}`} data-cols={cols} data-size={size} style={{...style,...(region===null?{gridTemplateRows:tracks.join(' '), '--pb-columns': cols}:{})}} onClickCapture={region===null&&partitioning?(event)=>{const row=event.target.closest('[data-pick-row]')?.dataset.pickRow;if(row!==undefined){event.stopPropagation();event.preventDefault();pickRow(Number(row),placed)}}:undefined} onPointerOver={partitioning?(event)=>{const row=event.target.closest('[data-pick-row]')?.dataset.pickRow;if(row!==undefined)setHoverRow(Number(row))}:undefined}>{out}</div>
  }

  // A frame: rows of the grid it sits in, a row for the first region's head, then for each region its rows and a row
  // for its foot, the dot its result goes into, shared with the next region's head; its name and inputs over them,
  // its output under them.
  function frameBlock(node, slot, region, style, card) {
    const isFolded = foldedParts.has(node.id)
    const { outputs, regions: ownRegions } = card
    const ports = inputDots(node, card)
    const waitingForInput = card.inputs.some((port) => !feeding(graph, node.id, port))
    const waitingForSetting = needsSetting?.(node)
    const unavailable = (text) => <Show value={null} scene="card" text={() => text} />
    const title = (
      <div className="pb-frame-head">
        <span className="pb-name">{icon(node)}<BoardLabel label={nameOf(node)} /></span>
        {editable?.(node)&&<Pencil className="pb-edit" size={12} aria-hidden="true" />}
      </div>
    )
    // Rows of the frame's grid: the first region's head, then each region's own rows and the row under them, which
    // holds its foot and, when another region follows, that region's head (parted from the foot by a solid line).
    const track = (k) => 2 * k + 1
    const info = ownRegions.map((r, index) => {
      const address = regionAddress(node.id, r.name)
      const { rows } = placement(graph, parts, address, { fixed })
      const branch = ownRegions.length > 1 ? regionLabel?.(node, index) ?? L(r.label) : null
      const opening = !isFolded && (regionNote?.(node, r.name) ?? (
        r.opens && waitingForInput ? unavailable(WORDS.notWired)
          : waitingForSetting ? unavailable(WORDS.notConfigured)
            : r.opens ? unavailable('—') : null
      ))
      const resultLabel = L(parts.portLabel?.(node, r.name)) || L(WORDS.conclusion)
      const regionName = ownRegions.length > 1 ? `${L(r.label)} ` : ''
      const wired = Boolean(feeding(graph, node.id, r.name))
      const result = !isFolded && (wired ? resultNote?.(node, r.name) ?? unavailable('—') : unavailable(WORDS.notWired))
      return { r, index, address, rows, branch, opening, resultLabel, regionName, wired, result }
    })
    // A region's head: its name, and the value it opens with the dot that gives it.
    const head = ({ r, index, branch, opening }, style) => (
      <header key={`head-${r.name}`} className={`pb-region-head ${r.opens ? 'has-port' : ''}`} style={style}>
        {index === 0 && title}
        {(branch || opening) && <div className="pb-region-readout">
          {branch && <em><BoardLabel label={branch} /></em>}
          {opening && <span className="pb-region-value">{opening}</span>}
        </div>}
        {r.opens && <span className="pb-out">{dot(outPort(sourceOf(node.id, r.name)), tr("{value} 的{value2}假设", {value: nameOf(node), value2: L(r.label)}), `is-out ${used(sourceOf(node.id, r.name)) ? 'is-wired' : ''}`)}</span>}
      </header>
    )
    // A region's foot: the dot its result goes into, and what the frame gives.
    const foot = ({ r, regionName, resultLabel, wired, result }, style) => (
      <footer key={`foot-${r.name}`} className="pb-closes" style={style}>
        <span className="pb-ins">
          <span className="pb-in">{dot(inPort(node.id, r.name), tr("{value}的{regionName}{resultLabel}", {value: nameOf(node), regionName, resultLabel}), `is-in ${wired ? 'is-wired' : 'is-open'}`)}</span>
        </span>
        {result && <div className="pb-region-readout"><span className="pb-region-value">{result}</span></div>}
      </footer>
    )
    const regions = [head(info[0], { gridRow: track(0) })]
    let k = 1
    for (const region of info) {
      regions.push(<Fragment key={`grid-${region.r.name}`}>{grid(region.address, { gridRow: `${track(k)} / span ${2 * region.rows - 1}` })}</Fragment>)
      k += region.rows
      const next = info[region.index + 1]
      regions.push(next
        ? <div key={`joint-${region.r.name}`} className="pb-region-joint" style={{ gridRow: track(k) }}>{foot(region)}{head(next)}</div>
        : foot(region, { gridRow: track(k) }))
      k += 1
    }
    return (
      <div key={node.id} className="pb-cell is-frame" data-slot={slot} data-region={region ?? ''} style={style}>
        <div className={`pb-frame ${parts.packed?.(node) ? 'is-packed' : ''} ${nodeClass?.(node) ?? ''} ${moving === node.id ? 'is-moving' : ''}`} data-family={parts.family(node)} style={parts.cardStyle?.(node)} {...cardInteraction(node)}>
          {ports.length > 0 && <span className={`pb-ins ${ports.length > 1 ? 'is-many' : ''}`}>{ports}</span>}
          {regions}
          {outDots(node, outputs, isFolded)}
        </div>
      </div>
    )
  }
  const tapPort = (event) => {
    if (!event.detail || partitioning) return
    const target = slotPortAt(event.target, event.clientX, event.clientY)
    if (!target || target === event.target.closest('[data-p]')) return
    event.stopPropagation()
    target.click()
  }
  return (
    <div className="pb-board" ref={board} style={{ ...slotMetrics, '--pb-slot-height': parts.traySize && `${parts.traySize.height}px` }} onClickCapture={tapPort} data-picked={picking ?? undefined} data-moving={moving ?? undefined} data-wires={wires} data-labelled={JSON.stringify(labels.map(wireKey))}>
      <div className="pb-tools">
        {!fixed && <SaveSlots phone board={{ graph, parts, change: onChange, types: onChange && types }} />}
        {/* Always there on an editable board; greyed out while there is nothing to clear (no onClear). */}
        {!fixed && <span className="pb-steps pb-clear"><ClearButton title={tr('清空整块板？')} lines={[tr('板上的元件和连线将全部移除，清空后仍可撤销。')]} onClear={onClear} size={16} /></span>}
        {!fixed&&manualBlocks&&blocks&&<button type="button" className="pb-partition" aria-label={L(WORDS.partition)} aria-pressed={partitioning} onClick={()=>{setPartitioning(!partitioning);setStartRow(null)}}><Group size={16} /></button>}
        {history && (
          <span className="pb-steps">
            <button type="button" onClick={history.undo} disabled={!history.canUndo} aria-label={tr('撤销')} title={tr('撤销')}><Undo2 size={16} /></button>
            <button type="button" onClick={history.redo} disabled={!history.canRedo} aria-label={tr('重做')} title={tr('重做')}><Redo2 size={16} /></button>
          </span>
        )}
        <button type="button" className="pb-wiremode" onClick={cycle} aria-label={tr("接线显示：{value}，点击切换为「{value2}」", {value: L(mode.label), value2: L(next.label)})}>
          <mode.Icon size={15} aria-hidden="true" />
          <span>{L(mode.label)}</span>
        </button>
      </div>
      <svg className="pb-wires" data-port-mask={portMask} aria-hidden="true" />
      <div className="pb-terms is-sources">
        {sources.map((node) => {
          const ports = cardPorts(parts, node)
          const view = parts.valueView?.(node)
          const { sourceMinWidth, tileHeight } = cardView(view)
          const style = { ...parts.cardStyle?.(node), ...(sourceMinWidth && { '--pb-source-min-width': `${sourceMinWidth}px` }) }
          return <div key={node.id} className={`pb-term ${ports.outputs.length > WIDE ? 'is-wide' : ''} ${named(node) ? 'is-named' : ''} ${nodeClass?.(node) ?? ''}`} data-family={parts.family(node)} data-terminal={node.id} data-view={view} data-picture={tileHeight ? '' : undefined} data-io={tr("输入", {}, "slot-board")} style={style} role="button" tabIndex={0} aria-label={plain(nameOf(node))} onClick={() => onNode(node.id)} onKeyDown={(event) => activateCard(event, node)}>
            {/* A source may take an input too (a reader told which layer to read). */}
            {ports.inputs.length > 0 && <span className={`pb-ins ${ports.inputs.length > 1 ? 'is-many' : ''}`}>{inputDots(node, ports)}</span>}
            <span className="pb-thumb">{thumb?.(node, 64)}</span>
            <span className="pb-name"><BoardLabel label={nameOf(node)} /></span>
            {tileExtra?.(node) && <span className="pb-param">{tileExtra(node)}</span>}
            {outDots(node, ports.outputs)}
            {tags(new Set([node.id]))}
          </div>
        })}
      </div>

      {grid(null)}

      <div className="pb-terms is-outputs" style={cols(sinks.length)}>
        {sinks.map((node) => {
          const ports = cardPorts(parts, node)
          return <div key={node.id} className={`pb-term is-output ${named(node) ? 'is-named' : ''} ${sinkClass?.(node) ?? ''} ${nodeClass?.(node) ?? ''}`} data-family={parts.family(node)} data-terminal={node.id} data-view={parts.valueView?.(node)} data-picture={cardView(parts.valueView?.(node)).tileHeight ? '' : undefined} data-io={tr("输出")} role="button" tabIndex={0} aria-label={plain(nameOf(node))} onClick={() => onNode(node.id)} onKeyDown={(event) => activateCard(event, node)}>
            <span className={`pb-ins ${ports.inputs.length > 1 ? 'is-many' : ''}`}>{inputDots(node, ports)}</span>
            {(sinkBody ? sinkBody(node) : <span className="pb-thumb">{thumb?.(node, 64)}</span>)}
            {tags(new Set([node.id]))}
            <span className="pb-name"><BoardLabel label={nameOf(node)} /></span>
          </div>
        })}
      </div>
    </div>
  )
}
