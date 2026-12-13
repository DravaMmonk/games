import { validPhonePoint } from './phone-field.js'
import { sourceOf, splitSource, srcNode } from '../wire-source.js'
import { byId, canRemoveCard, feeding } from './model.js'
import { lockedCards } from './presets.js'
import { frameTree, regionAddress, splitRegion } from './regions.js'
import { VIRTUAL_INPUT, VIRTUAL_OUTPUT } from './virtual-terminals.js'

function allocator(graph) {
  const taken = new Set(graph.nodes.map(node => node.id))
  return stem => {
    let index = 1
    while (taken.has(stem + index)) index++
    const id = stem + index
    taken.add(id)
    return id
  }
}

// Replace a group as one edit, retaining the first card's place in the board and in its visual block.
function replace(graph, ids, anchor, added, wires) {
  const nodes = graph.nodes.flatMap(node => node.id === anchor ? added : ids.has(node.id) ? [] : [node])
  if (!graph.blocks) return { ...graph, nodes, wires }
  const roots = added.filter(node => !node.in).map(node => node.id)
  const blocks = graph.blocks.map(block => ({
    ...block, nodes: block.nodes.flatMap(id => id === anchor ? roots : ids.has(id) ? [] : [id]),
  })).filter(block => block.nodes.length)
  return { ...graph, nodes, wires, blocks }
}

export function packableCards(graph, parts, region) {
  const locked = lockedCards(graph)
  return graph.nodes.filter(node => (node.in ?? null) === region && canRemoveCard(parts, node, locked))
}

// A stateful play can declare resources that must stay in one evaluation scope.
function crossesState(nodes, selected, resolve) {
  const owners = new Map()
  for (const node of nodes) {
    const key = resolve?.(node.type)?.stateKey?.(node)
    if (key == null) continue
    const inside = selected.has(node.id)
    if (owners.has(key) && owners.get(key) !== inside) return true
    owners.set(key, inside)
  }
  return false
}

/** Cut at signal boundaries, never at consumers. A frame and its scoped contents travel together. */
export function planPackage(graph, parts, selection, resolve) {
  const first = byId(graph, selection[0])
  if (!first) return { error: 'empty' }
  const region = first.in ?? null
  const eligible = new Set(packableCards(graph, parts, region).map(node => node.id))
  if (!selection.every(id => eligible.has(id))) return { error: 'protected' }
  const ids = frameTree(graph.nodes).included(selection)
  if (crossesState(graph.nodes, ids, resolve)) return { error: 'state' }
  const members = graph.nodes.filter(node => ids.has(node.id))
  for (const node of members) {
    const def = resolve?.(node.type)
    const ports = parts.inputs(node)
    const missing = ports.filter(port => feeding(graph, node.id, port) == null)
    if ((!def?.idle && missing.some(port => !def?.optional?.includes(port))) ||
        (ports.length && missing.length === ports.length && def?.optional && !def.bare)) return { error: 'unwired', node }
  }

  const incoming = new Map(), outgoing = new Map()
  const internal = [], outside = []
  const allocate = allocator(graph)
  function terminal(map, ref, source) {
    if (!map.has(ref)) {
      const stem = source ? 'in' : 'out'
      const name = stem + (map.size + 1)
      const node = { id: allocate(stem), type: source ? VIRTUAL_INPUT : VIRTUAL_OUTPUT, params: { name } }
      map.set(ref, { ref, node, name, signal: parts.signalOf?.(graph, ref) })
    }
    return map.get(ref)
  }
  for (const wire of graph.wires) {
    const from = ids.has(srcNode(wire.from))
    if (ids.has(wire.to)) {
      internal.push(from ? wire : { ...wire, from: terminal(incoming, wire.from, true).node.id })
    } else {
      if (from) terminal(outgoing, wire.from, false)
      outside.push(wire)
    }
  }
  if (!outgoing.size) return { error: 'no-output' }
  const inputs = [...incoming.values()], outputs = [...outgoing.values()]
  const body = members.map(node => {
    if (node.in !== region || !region) return node
    const { in: _parent, ...root } = node
    return root
  })
  const circuit = {
    nodes: [...inputs.map(pin => pin.node), ...body, ...outputs.map(pin => pin.node)],
    wires: [...internal, ...outputs.map(({ ref, node }) => ({ from: ref, to: node.id, port: 'in' }))],
  }
  const id = allocate('chip')
  function collapse(type) {
    const { x, y, slot, phone } = first
    const chip = { id, type, params: {}, x, y, slot, phone, ...(region && { in: region }) }
    const wires = outside.map(wire => outgoing.has(wire.from)
      ? { ...wire, from: sourceOf(chip.id, outputs.length > 1 ? outgoing.get(wire.from).name : null) }
      : wire)
    wires.push(...inputs.map(({ ref, name }) => ({ from: ref, to: chip.id, port: name })))
    return replace(graph, ids, first.id, [chip], wires)
  }
  return { original: graph, anchor: first.id, circuit, inputs, outputs, collapse }
}

/** Inline one private copy. Remap frame addresses as well as wires. An unplugged input stays unplugged. */
export function expandPackage(graph, chip, part, resolve) {
  if (lockedCards(graph).has(chip.id)) return null
  const allocate = allocator(graph)
  const inner = part.graph
  const pins = new Map(), outlets = new Map(), ids = new Map()
  const members = []
  for (const node of inner.nodes) {
    if (node.type === VIRTUAL_INPUT) pins.set(node.id, feeding(graph, chip.id, node.params.name))
    else if (part.terminals.includes(node.type)) {
      const input = inner.wires.find(wire => wire.to === node.id)
      if (!input) return null
      outlets.set(part.outputs.length === 1 ? null : node.params.name, input.from)
    } else {
      if (part.children?.[node.type] && !part.children[node.type].original) return null
      ids.set(node.id, allocate('part'))
      members.push(node)
    }
  }
  const translate = ref => {
    const [id, key] = splitSource(ref)
    return pins.has(id) ? pins.get(id) : ids.has(id) ? sourceOf(ids.get(id), key) : null
  }
  const anchor = members.find(node => node.id === part.anchor) ?? members.find(node => !node.in)
  const nodes = members.map(node => {
    const [owner, region] = splitRegion(node.in)
    const { locked: _locked, fixed: _fixed, ...copy } = node
    // A snapshotted course part is a private implementation detail of its parent.
    // Return its original, editable card only when the host can still offer it.
    const original = part.children?.[node.type]?.original
    const placed = { ...copy, ...original, id: ids.get(node.id) }
    if (owner) return { ...placed, in: regionAddress(ids.get(owner), region) }
    const x = (chip.x ?? 0) + (node.x ?? 0) - (anchor.x ?? 0)
    const y = (chip.y ?? 0) + (node.y ?? 0) - (anchor.y ?? 0)
    let phone = node === anchor ? chip.phone : undefined
    if (!phone && [node.phone, anchor.phone, chip.phone].every(validPhonePoint)) {
      phone = {
        x: Math.max(0, Math.min(1, chip.phone.x + node.phone.x - anchor.phone.x)),
        y: Math.max(0, chip.phone.y + node.phone.y - anchor.phone.y),
      }
    }
    return { ...placed, x, y, in: chip.in, slot: node === anchor ? chip.slot : undefined, phone }
  })
  const wires = []
  for (const wire of graph.wires) {
    if (wire.to === chip.id) continue
    const [id, key] = splitSource(wire.from)
    if (id !== chip.id) wires.push(wire)
    else {
      const from = translate(outlets.get(key))
      if (from != null) wires.push({ ...wire, from })
    }
  }
  for (const wire of inner.wires) {
    const from = translate(wire.from)
    if (ids.has(wire.to) && from != null) wires.push({ from, to: ids.get(wire.to), port: wire.port })
  }
  const result = replace(graph, new Set([chip.id]), chip.id, nodes, wires)
  return crossesState(result.nodes, new Set(ids.values()), resolve) ? null : result
}
