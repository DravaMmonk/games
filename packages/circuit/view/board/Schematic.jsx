import { sourceOf, srcNode } from "../../core/wire-source.js"
import { useLayoutEffect, useMemo, useRef } from 'react'
import { L } from 'kernel/view'

import Glyph from "./Glyph.jsx"
import BoardLabel from './BoardLabel.jsx'
import { cardPorts } from "../../core/board/card-ports.js"
import { schematic } from "../../core/board/schematic.js"
import { inPort, outPort } from "../../core/board/model.js"
import { regionAddress } from "../../core/board/regions.js"
import { wirePath } from '../../core/wires.js'
import { appearanceAt, wireMarkup, wirePattern } from './wire-appearance.js'

// A board to read, the same on a desktop and a phone: small chips in rows from top to bottom (schematic.js), each a
// part's name over what it holds, thin wires between their edges. Nothing on it is edited: no ports to press, no
// slots, no tools. A frame is a box around its regions, each a board of its own.

// Where an element sits in `root`, by its offsets: a window still animating in does not skew it.
function spot(el, root) {
  let [x, y] = [0, 0]
  for (let at = el; at && at !== root; at = at.offsetParent) {
    x += at.offsetLeft
    y += at.offsetTop
  }
  return { x, y }
}

// A part's settings as one line: their values alone, in the order the part lists them.
const settingsOf = (node) => Object.values(node.params ?? {}).filter((v) => ['string', 'number'].includes(typeof v) && v !== '').join(' · ')

function draw(root, graph, parts) {
  const svg = root.querySelector(':scope > .sk-wires')
  const find = (attr, value) => root.querySelector(`[${attr}="${CSS.escape(value)}"]`)
  const nodeOf = (id) => graph.nodes.find((n) => n.id === id)
  let markup = ''
  for (const wire of graph.wires) {
    const [from, to] = [find('data-p', outPort(wire.from)), find('data-p', inPort(wire.to, wire.port))]
    if (!from || !to) continue
    const d = wirePath(spot(from, root), spot(to, root), { vertical: true })
    markup += wireMarkup(d, wirePattern(parts, nodeOf, wire, graph), { family: parts.family(nodeOf(srcNode(wire.from)) ?? {}), style: parts.wireStyle?.(wire, graph), casing: false })
  }
  svg.setAttribute('width', root.offsetWidth)
  svg.setAttribute('height', root.offsetHeight)
  svg.innerHTML = markup
}

/**
 * @param graph, parts              the circuit and the game's description of its nodes (model.js)
 * @param value(node)               what a part holds (nothing: the chip is its name alone)
 * @param param(node)               a line under its name; without it, the part's settings (node.params) as they are
 * @param outNote(node, key)        what each of several outputs carries
 * @param regionNote, resultNote    (node, region) in a frame's region: what it opens, and what the frame gives
 * @param lit                       the id of the part the current step is in
 * @param onOpen(id)                opens the detail of a terminal or packed part
 */
export default function Schematic({ graph, parts, value, param, outNote, regionNote, resultNote, lit = null, onOpen }) {
  const root = useRef(null)
  const made = useMemo(() => schematic(graph, parts), [graph, parts])
  useLayoutEffect(() => {
    const el = root.current
    const paint = () => draw(el, graph, parts)
    paint()
    const observer = new ResizeObserver(paint)
    observer.observe(el)
    return () => observer.disconnect()
  })

  const byId = (id) => graph.nodes.find((n) => n.id === id)
  const nodeOf = (id) => graph.nodes.find(node => node.id === id)
  const anchor = (p) => <i className="sk-pin" data-p={p} data-port-shape={appearanceAt(parts, nodeOf, p, graph).shape} />
  const icon = (node) => {
    const i = parts.icon?.(node)
    return parts.role(node) === 'part' || i ? <i className="pb-glyph"><Glyph part={parts.role(node) === 'part' ? node.type : null} icon={i} size={18} /></i> : null
  }
  // Inputs along the top edge in the part's own order, named only where the game names them.
  const ins = (node, ports) => {
    if (!ports.length) return null
    const named = ports.length > 1 && ports.some((p) => parts.portLabel?.(node, p))
    return <span className={`sk-ins ${named ? 'is-named' : ''}`}>{ports.map((p) => <span key={p}>{anchor(inPort(node.id, p))}{named && <BoardLabel label={L(parts.portLabel?.(node, p))} />}</span>)}</span>
  }
  // Outputs along the bottom edge: one in the middle, or each under its name and what it carries.
  const outs = (node, list) => {
    if (!list.length) return null
    if (list.length === 1 && list[0].key === null) return <span className="sk-outs">{anchor(outPort(node.id))}</span>
    return (
      <span className="sk-outs is-named">
        {list.map((o) => (
          <span key={o.key}>
            {o.glyph ? <em dangerouslySetInnerHTML={{ __html: o.glyph }} /> : <em><BoardLabel label={L(o.short ?? o.label)} /></em>}
            {outNote?.(node, o.key)}
            {anchor(outPort(sourceOf(node.id, o.key)))}
          </span>
        ))}
      </span>
    )
  }
  const face = (node) => ({
    'data-part': node.id,
    'data-family': parts.family(node),
    style: parts.cardStyle?.(node),
    ...(onOpen && (parts.role(node) !== 'part' || parts.packed?.(node)) ? {
      role: 'button', tabIndex: 0, onClick: (event) => { event.stopPropagation(); onOpen(node.id) },
      onKeyDown: (event) => {
        if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); event.stopPropagation(); onOpen(node.id) }
      },
    } : {}),
  })
  const name = (node) => <span className="sk-name">{icon(node)}<BoardLabel label={L(parts.label(node))} /></span>

  function chip(node, ports) {
    const role = parts.role(node)
    if (role !== 'part') return <div key={node.id} className={`sk-end ${role === 'sink' ? 'is-out' : ''}`} {...face(node)}>{ins(node, ports.inputs)}{name(node)}{outs(node, ports.outputs)}</div>
    const [held, setting] = [value?.(node), param ? param(node) : settingsOf(node)]
    return (
      <div key={node.id} className={`sk-chip ${parts.packed?.(node) ? 'is-packed' : ''} ${node.id === lit ? 'is-step' : ''}`} {...face(node)}>
        {ins(node, ports.inputs)}
        {name(node)}
        {setting && <span className="pb-param">{setting}</span>}
        {held && <span className="pb-thumb sk-value">{held}</span>}
        {outs(node, ports.outputs)}
      </div>
    )
  }

  function frame(node, ports) {
    return (
      <div key={node.id} className={`sk-frame ${node.id === lit ? 'is-step' : ''}`} {...face(node)}>
        {ins(node, ports.inputs)}
        {name(node)}
        {ports.regions.map((r) => (
          <section key={r.name} className="sk-region">
            <header>
              {ports.regions.length > 1 && <b><BoardLabel label={L(r.label)} /></b>}
              {r.opens && <em><BoardLabel label={L(r.output?.label)} /></em>}
              {regionNote?.(node, r.name)}
              {r.opens && anchor(outPort(sourceOf(node.id, r.name)))}
            </header>
            {rows(regionAddress(node.id, r.name))}
            <footer>
              {anchor(inPort(node.id, r.name))}
              <em><BoardLabel label={L(parts.portLabel?.(node, r.name))} /></em>
              {resultNote?.(node, r.name)}
            </footer>
          </section>
        ))}
        {outs(node, ports.outputs)}
      </div>
    )
  }

  function rows(scope) {
    return (
      <div className="sk-rows">
        {made.rows(scope).map((row, k) => (
          <div key={k} className="sk-row">
            {row.map((item) => {
              const node = byId(item.id)
              const ports = cardPorts(parts, node)
              return ports.regions.length ? frame(node, ports) : chip(node, ports)
            })}
          </div>
        ))}
      </div>
    )
  }

  return (
    <div className="sk-board" ref={root}>
      {rows(null)}
      <svg className="sk-wires" aria-hidden="true" />
    </div>
  )
}
