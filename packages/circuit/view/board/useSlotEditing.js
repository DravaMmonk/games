import { constrainPhoneDrag, phoneDestination, positionPart, startPhoneDrag, syncPhoneFields } from './phone-placement.js'
import { T as catalogText } from 'kernel/words'
import { srcNode } from "../../core/wire-source.js"
import { socketAt } from './wire-target.js'
import { slotPortAt } from "../../core/board/slot-ports.js"
import { useEffect, useRef, useState } from 'react'
import { enableDrag } from '../drag.js'

import { cue, L } from "kernel/view"
import { tr } from 'kernel/words'

import { byId, canRemoveCard, ends, isPart, layout, parsePort, spotIn, removeNode, wireRefusal } from "../../core/board/model.js"
import { leavesLockedRegion, lockedCards, PRESET_CARD_REFUSAL } from "../../core/board/presets.js"
import { drawWires } from "./SlotBoard.jsx"
import { moveInto } from "../../core/board/frames.js"
import { transferBlockMembers, withNewSlots } from "../../core/board/blocks.js"
import { regionsFit, regionsOf } from "../../core/board/regions.js"
import { useGraphAssembly } from "./useGraphAssembly.js"
import { cardOrder } from "../../core/board/card-order.js"
import { useBoardNumber } from './BoardLabel.jsx'

const buzz = (pattern = 8) => navigator.vibrate?.(pattern)

/**
 * Drag by holding a part, or choose Move and tap a destination. Only the body of
 * the field accepts parts. Each proof frame has its own coordinate system.
 * Logical slots are still used for ordering, block membership and old saves.
 *
 * @param graph, onChange(graph), parts            the circuit and the game's description of its nodes (model.js)
 * @param create(graph, type, region) → { graph, id }  add a part in the field or a nested region
 * @param label(node)                              a block's own name (without its number)
 * @param openNode(id), openSlot(region, point)       the game's sheets for a block and an empty slot
 * @param root, scroller                           refs to the element that holds the board and tray, and to the board's
 *                                                 scrolling pane (drags start inside `root` and scroll `scroller`)
 * @param history                                  the editing session's undo and redo
 * @returns state and handlers for SlotBoard (`history`: its undo and redo), Tray and Notice
 */
const DOES_NOT_FIT = {zh:'这里放不下这个元件。',en:'This part does not fit here.'}

export function useSlotEditing({ graph, onChange, parts, create, label, openNode, openSlot, root, scroller, history, locked = false, canMove = () => true }) {
  const boardNumber = useBoardNumber()
  const assembly = useGraphAssembly(graph, parts, {
    locked,
    commit: (next, op) => {
      buzz(op === 'unplug' ? [6, 30, 6] : 8)
      edit(next, op === 'unplug' ? catalogText("拆掉了一根线") : null)
    },
    reject: reason => { buzz(20); refuse(reason) },
    move: ({ id, slot }) => movePart(id, slot.region, slot.point),
    catalog: ({slot}) => openSlot?.(slot.region, slot.point),
  })
  const { port: picking, part: selectedId, clear: unpick, link: wire, wireToCard } = assembly
  const [toast, setToast] = useState(null) // a { zh, en } pair, read in the current language when shown
  const { sources, steps, sinks } = layout(graph, parts)
  const protectedIds = lockedCards(graph)
  const canRemove = (node) => canRemoveCard(parts, node, protectedIds)
  const wouldLeave = (node, region) => leavesLockedRegion(protectedIds, node, region)
  // Parts are numbered in reading order: the board's slots, and a frame's regions right after the frame.
  const orderOf = (g) => cardOrder(g, parts)
  const ordered = orderOf(graph)
  // A part's name with its number on board `g` (the board as it is, or as it is about to be).
  const nameIn = (g, node, order = g === graph ? ordered : orderOf(g)) => {
    if (!node) return ''
    if (!isPart(parts, node)) return L(label(node))
    const index = order.indexOf(node.id)
    return `${boardNumber(index)} ${L(label(node))}`
  }
  const nameOf = (node) => nameIn(graph, node)
  const refuse = reason => {
    cue('blocked')
    setToast(reason)
  }
  const edit = (next, note) => {
    if (locked) return
    unpick()
    onChange(next)
    setToast(note ?? null)
  }
  const step = (go) => () => {
    if (locked) return
    buzz()
    go()
    setToast(null)
    unpick()
  }
  useEffect(() => {
    if (!toast) return undefined
    const timer = setTimeout(() => setToast(null), 3600)
    return () => clearTimeout(timer)
  }, [toast])

  // Wiring: a source (an output dot) to a sink (an input dot), in either order.
  const canLand = (p) => {
    const wire = picking && ends(picking, p)
    return Boolean(wire && !wireRefusal(graph, parts, wire))
  }
  const onPort = p => {
    if (locked) return
    setToast(null)
    buzz(4)
    assembly.tapPort(p)
  }
  const movePart = (id, region, point) => {
    const node = byId(graph, id)
    unpick()
    if (!node) return
    if (wouldLeave(node, region)) return refuse(PRESET_CARD_REFUSAL)
    let next = graph
    if ((node.in ?? null) !== region) {
      next = moveInto(graph, parts, id, region, ...spotIn(graph, region))
      if (next === graph) return refuse(DOES_NOT_FIT)
      if (next.blocks) next = transferBlockMembers(next, parts, [{ id, block: null }])
    }
    const placed = positionPart(root.current, next, id, region, point)
    if (!placed) return refuse(DOES_NOT_FIT)
    buzz()
    setToast(null)
    onChange(placed, { keep: next.wires.length === graph.wires.length })
  }
  const onNode = (id, { inspect = false } = {}) => {
    if (locked) return
    const node = byId(graph, id)
    if (!node) return
    buzz(4)
    setToast(null)
    if (picking) return assembly.tapPart(id)
    if (inspect || !isPart(parts, node) || !canMove(id)) {
      unpick()
      return openNode(id)
    }
    assembly.tapPart(id)
  }
  const onSlot = (region, point) => assembly.tapSlot({ region, point })

  const resizeFrame = (id, span) => {
    history.separate()
    setToast(null)
    unpick()
    onChange({ ...graph, nodes: graph.nodes.map((node) => {
      if (node.id !== id) return node
      const { span: _span, ...rest } = node
      return span === undefined ? rest : { ...rest, span }
    }) }, { keep: true })
  }

  // Placing parts. Wiring is always the player's.
  const place = (type, region = null, point) => {
    const { id, graph: next } = create(graph, type, region)
    const node = byId(next, id)
    if (!node || !isPart(parts, node) || (node.in ?? null) !== region || !regionsFit(next, parts)) return refuse(DOES_NOT_FIT)
    buzz()
    edit(withNewSlots(positionPart(root.current, next, id, region, point, regionsOf(parts, node).length > 0), parts))
    requestAnimationFrame(() => {
      const tile = root.current?.querySelector('[data-part="' + CSS.escape(id) + '"]')
      tile?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    })
  }
  const remove = (id) => {
    if (protectedIds.has(id)) return refuse(PRESET_CARD_REFUSAL)
    const node = byId(graph, id)
    if (!canRemove(node)) return
    buzz([6, 40, 6])
    unpick()
    edit(removeNode(graph, parts, id), { zh: `删除了「${nameOf(node)}」`, en: `Deleted "${nameOf(node)}"` })
  }

  // Drag and drop on the board, the tray and the dots, through the kit's drag.js. Handlers read the latest state
  // through a ref.
  const latest = useRef(null)
  useEffect(() => {
    latest.current = { graph, parts, wire, place, movePart, remove, canMove, unpick, wireToCard, locked }
  })
  useEffect(() => {
    const el = root.current
    if (!el) return undefined
    const board = () => el.querySelector('.pb-board')
    const handlers = {
      scroller: scroller.current,
      hitAt: e => {
        if (e.pointerType !== 'touch' || !e.target.closest('[data-p]')) return
        const hit = document.elementFromPoint(e.clientX, e.clientY)
        if (hit?.closest('.pb-name, .pb-frame-head, .pb-region-readout')) return hit
      },
      portAt: (element, x, y) => el.classList.contains('drag-port') ? null : slotPortAt(element, x, y),
      socketAt: (x, y, from) => socketAt(board()?.querySelectorAll('.pb-dot[data-p]') ?? [], x, y, from, (to) => {
        const { graph, parts } = latest.current
        const wire = ends(from, to)
        return wire && !wireRefusal(graph, parts, wire)
      }),
      start: g => {
        if (g.kind === 'port') latest.current.unpick()
        else startPhoneDrag(g)
      },
      constrain: constrainPhoneDrag,
      // drag.js has applied the part's transform before this callback; read the moved ports, including frame contents.
      move: (g) => {
        const el = board()
        if (el) drawWires(el, latest.current.graph, latest.current.parts, g.kind === 'port' ? { from: g.id, to: g.over?.dataset.p, x: g.x, y: g.y } : undefined)
      },
      drop: (g) => {
        const now = latest.current
        if (now.locked) return
        const over = g.over
        if (g.kind === 'port' && over) {
          if (over.dataset.p && over.dataset.p !== g.id) now.wire(g.id, over.dataset.p)
          else if (over.dataset.part) now.wireToCard(g.id, over.dataset.part)
        }
        if (g.kind === 'part' && over?.matches('[data-trash]')) {
          if (now.canMove(g.id)) now.remove(g.id)
        } else if (g.kind !== 'port') {
          const dest = phoneDestination(g)
          if (dest) {
            const { point, region } = dest
            if (g.kind === 'tray') now.place(g.id, region, point)
            else now.movePart(g.id, region, point)
          }
        }
        handlers.end()
      },
      end: () => {
        const el = board()
        if (!el) return
        syncPhoneFields(el, latest.current.graph)
        drawWires(el, latest.current.graph, latest.current.parts)
      },
    }
    return enableDrag(el, () => latest.current.locked ? null : handlers)
  }, [])

  const selected = selectedId && byId(graph, selectedId)
  const pickNote = picking && (() => {
    const p = parsePort(picking)
    const node = byId(graph, srcNode(p.id))
    const many = parts.inputs(node).length > 1
    return p.side === 'out'
      ? tr("「{value}」要接到哪里？请点击一个输入口（元件顶部的圆点）或目标元件", {value: nameOf(node)})
      : tr("「{value}」{value2}读哪个结果？点一个输出口（元件底下的圆点），或点那个元件", {value: nameOf(node), value2: { zh: String(many ? `的 ${L(parts.portLabel?.(node, p.port) ?? p.port)} ` : ''), en: String(many ? ` ${L(parts.portLabel?.(node, p.port) ?? p.port)}` : '') }})
  })()

  return {
    picking, unpick, canLand,
    selection: selected ? {
      id: selectedId,
      name: nameOf(selected),
      moving: assembly.moving,
      toggleMove: assembly.toggleMove,
      nudge: (dx, dy) => {
        const card = root.current.querySelector(`[data-part="${CSS.escape(selectedId)}"]`)
        if (!card) return unpick()
        const field = card.closest('[data-phone-field]').getBoundingClientRect()
        const r = card.getBoundingClientRect()
        onSlot(selected.in ?? null, { x: r.left + r.width / 2 - field.left + dx, y: r.top + r.height / 2 - field.top + dy })
      },
      inspect: () => openNode(selectedId),
      remove: canRemove(selected) ? () => remove(selectedId) : null,
      clear: unpick,
    } : null, onPort, onNode, onSlot, nameOf,
    place, resizeFrame, remove, canRemove, edit, toast, say: setToast, pickNote,
    history: { ...history, undo: step(history.undo), redo: step(history.redo) },
    sources, steps, sinks, order: ordered,
  }
}
