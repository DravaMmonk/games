// The board of a circuit task (games/design/README.md 6.3): the cards the task gives it, where they stand, how a saved board
// still fits the task, and the board as blueprint text. A domain says which cards its tasks give:
//
//   circuitBoard({ cards, breaksCycle, portAppearance, pack = packed, right, gap, text }) → { FIXED, FIXED_PARTS, isFixed, portsIn, portsOut, labelOf,
//     sourceFor, fixedOf, startBoard, fits, carriedOnto, wiring, fromText, toText, pack }
//       cards  [{ type, side: 'left' | 'right', of(task) → [{ name, label }], params?(port), part?, group?(task) }]
//              in board order: the cards a level gives (its inputs, outputs, wires…), each a source on the left or a sink
//              on the right unless it gives its own part (a line heard, a line driven); group(task) → [{ name, label,
//              members: [port name] }] ports of a left card that stand on one card together, one output a member (a
//              board reads it as `group.member`), while the task's ports, and a part its board becomes, stay one each
//       breaksCycle(node, part)  whether the part can break an immediate dependency cycle
//       defaultPortType  a board's signal type when a terminal or built part omits its own
//       portAppearance(node, input, output, task, type)  optional { shape, wire } override
//       pack   how to make a reusable part from a board; defaults to the circuit packer
//       text   how a card's settings read from and spell as blueprint text ({ read(node, key, v), value(node, key, v) }:
//              ../circuit/text.js); by default a setting is kept as the words it is written in
//     A task that gives the board it opens on (`starter`, blueprint text read like its answer) starts on a copy of it.
//   INPUTS, OUTPUTS   the cards most boards are given: a task's inputs down the left, its outputs down the right
//   flowBoard()       the board of a domain whose levels give just those, run once
//   primitivesOnly(board, parts)   a course of the game's primitives alone
//
// A board is { nodes: [{ id, type, params, x?, y? }], wires: [{ from, to, port }] }; as text it is the kernel's
// blueprint (../circuit/text.js), read and checked there.
import { sourceOf, srcNode } from "./wire-source.js"
import { printLines, readLines } from "./board/text.js"
import { packed, sink, source } from "./boards.js"
import { portsOf } from "./circuit.js"
import { partRegions } from "./board/regions.js"
import { boardFits, wirePortRefusal } from "./board/model.js"

// A setting kept as the words it is written in ({ reg: 'A', start: '1' }); the parts read them.
const WORDS = { read: (_node, _key, v) => String(v) }

/** The fixed cards have the task's ids, types and settings, in any order. */
export function fixedCardsFit(board, given, isFixed) {
  const signature = (nodes) => nodes.filter((node) => isFixed(node.type))
    .map((node) => JSON.stringify([node.id, node.type, Object.entries(node.params ?? {}).sort()])).sort().join()
  return signature(board.nodes) === signature(given)
}

export function circuitBoard({ cards, breaksCycle, defaultPortType, portAppearance, pack = packed, right = 980, gap = 140, text = WORDS }) {
  const FIXED = cards.map((c) => c.type)
  // A left card that groups ports gives each member as an output of its own.
  const grouping = source({ outputs: (node) => node.params?.members?.split(',') ?? null, eval: (_, node, ctx, key) => ctx.bind?.[node.params.members ? key : node.params.name] })
  const FIXED_PARTS = Object.fromEntries(cards.map((c) => [c.type, c.part ?? (c.side === 'left' ? (c.group ? grouping : source()) : sink())]))
  const side = (task, s) => cards.filter((c) => c.side === s).flatMap((c) => c.of(task).map((p) => ({ card: c, port: p })))
  const portsIn = (task) => side(task, 'left').map((x) => x.port)
  const portsOut = (task) => side(task, 'right').map((x) => x.port)
  const groupsOf = (task) => cards.flatMap((c) => c.group?.(task) ?? [])
  const groupOf = (task, name) => groupsOf(task).find((g) => g.members.includes(name))
  /** What a task's port, or a group of its ports, is called. */
  const labelOf = (task, name) => [...portsIn(task), ...portsOut(task), ...groupsOf(task)].find((p) => p.name === name)?.label ?? name
  /** Where a wire from one of a task's ports on the left starts: its card, or its output on its group's card. */
  const sourceFor = (task, name) => {
    const group = groupOf(task, name)
    return group ? sourceOf(group.name, name) : name
  }
  // A side's cards: a port's own, or its group's, where the group's first member stands.
  const placed = (task, s) => side(task, s).flatMap(({ card, port }) => {
    const group = card.group && groupOf(task, port.name)
    if (!group) return [{ id: port.name, type: card.type, params: card.params ? card.params(port) : { name: port.name } }]
    return group.members[0] === port.name ? [{ id: group.name, type: card.type, params: { name: group.name, members: group.members.join(',') } }] : []
  })
  const fixedOf = (task) => [...placed(task, 'left').map((n, k) => ({ ...n, x: 20, y: 40 + k * gap })), ...placed(task, 'right').map((n, k) => ({ ...n, x: right, y: 40 + k * gap }))]
  const copy = (b) => ({ nodes: b.nodes.map((n) => ({ ...n, params: { ...n.params } })), wires: b.wires.map((w) => ({ ...w })) })
  const startBoard = (task) => (task.starter ? copy(task.starter) : { nodes: fixedOf(task), wires: [] })
  const isFixed = (type) => FIXED.includes(type)
  const sinks = new Set(cards.filter((c) => c.side === 'right').map((c) => c.type))

  /** Whether a saved board still fits its task's cards, regions and wires. */
  const fits = (board, task, circuit, parts = wiring(task, circuit)) => boardFits(board, parts, circuit.partOf)
    && fixedCardsFit(board, fixedOf(task), isFixed)

  /** A board from another level brought onto `task`: its placed parts and their wires, and its wires to the fixed cards this task has too. */
  const carriedOnto = (task, board, parts) => {
    const fixed = fixedOf(task)
    const placed = board.nodes.filter((n) => !isFixed(n.type))
    const own = new Map(fixed.map((n) => [n.id, n]))
    const nodes = [...fixed, ...placed]
    const next = new Map(nodes.map((node) => [node.id, node]))
    const old = new Map(board.nodes.map((node) => [node.id, node]))
    const wires = board.wires.filter((wire) => {
      const from = srcNode(wire.from)
      return (!own.has(from) || old.get(from)?.type === own.get(from).type)
        && !wirePortRefusal(parts, wire, (id) => next.get(id))
    })
    return { ...board, nodes, wires }
  }

  /** How the editor and the blueprint reader wire a task's cards (../circuit/model.js parts): `circuit` is the course read. */
  const wiring = (task, circuit) => ({
    ...(breaksCycle && { breaksCycle: node => breaksCycle(node, circuit.partOf(node.type)) }),
    ...(portAppearance && { portAppearance: (node, input, output, type) => portAppearance(node, input, output, task, type) }),
    portType(node, input, output) {
      if (task && isFixed(node.type)) {
        if (defaultPortType) return defaultPortType
        const ports = sinks.has(node.type) ? portsOut(task) : portsIn(task)
        return ports.find(p => p.name === (output ?? node.id))?.type
      }
      const part = circuit.partOf(node.type)
      const type = input != null ? part?.inputTypes?.[input] : output != null ? part?.outputTypes?.[output] : part?.outputType
      // A primitive with a generic hole (e.g. NOT) still handles only
      // truth values when the entire board is a truth circuit.
      return defaultPortType && (!type || type === 'kernel/any') ? defaultPortType : type
    },
    text,
    frames: partRegions(circuit.partOf),
    inputs: (n) => {
      if (sinks.has(n.type)) return ['in']
      if (isFixed(n.type)) return []
      // A built part's inputs are its own ports (by default its board's inputs, in the shape the node's form picks).
      if (circuit.BUILT[n.type]) return portsOf(circuit.BUILT[n.type], n)
      const part = circuit.partOf(n.type)
      return part ? portsOf(part, n) : []
    },
    role: (n) => (sinks.has(n.type) ? 'sink' : isFixed(n.type) ? 'source' : 'part'),
    packed: (n) => Boolean(circuit.BUILT[n.type]),
    // A built part's outputs are its board's; a part's (a group card's members, a game's part of several), its own.
    outputs: (n) => {
      if (circuit.BUILT[n.type]) {
        const outs = portsOut(circuit.builtBy(n.type, n.params))
        return outs.length > 1 ? outs.map((o) => ({ key: o.name, label: o.label })) : null
      }
      const keys = circuit.partOf(n.type)?.outputs?.(n)
      if (!keys || (keys.length === 1 && keys[0] === null)) return null
      return keys.map((key) => ({ key, label: isFixed(n.type) ? labelOf(task, key) : key }))
    },
  })

  /** The board blueprint lines describe on `task` (the kernel's reader); throws the first { line, zh, en } it cannot read. */
  const fromText = (lines, task, circuit) => readLines(lines, { nodes: fixedOf(task), wires: [] }, wiring(task, circuit), circuit.types())
  /** A board as blueprint lines, as content writes it (no header): what fromText reads back on the task. */
  const toText = (board, task, circuit) => printLines(board, wiring(task, circuit))

  return { FIXED, FIXED_PARTS, isFixed, portsIn, portsOut, labelOf, sourceFor, fixedOf, startBoard, fits, carriedOnto, wiring, fromText, toText, pack }
}

/** A task's inputs down the left of its board, and its outputs down the right. */
export const INPUTS = { type: 'in', side: 'left', of: (task) => task.inputs ?? [] }
export const OUTPUTS = { type: 'out', side: 'right', of: (task) => task.outputs ?? [] }

/** The board of a domain whose levels give it only inputs and outputs, and that runs once. */
export const flowBoard = () => circuitBoard({ cards: [INPUTS, OUTPUTS], right: 900, gap: 120 })

/** A circuit with declared parts, used before a course's packed implementations are assembled and in tools. */
export const primitivesOnly = (board, parts) => ({ board, BUILT: {}, partOf: (t) => board.isFixed(t) ? board.FIXED_PARTS[t] : Object.hasOwn(parts, t) ? parts[t] : undefined, types: () => Object.keys(parts).filter((t) => !board.isFixed(t)), builtBy: () => null })
