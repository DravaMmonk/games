// Player-owned circuit artifacts. Versions are immutable; the visible library points at the latest publication.
import { packed, sink, source, withBoardRuntime } from 'circuit'
import { canonicalJson, sameJson } from 'kernel'


import { defaultOf } from 'circuit'
import { operationPart } from 'circuit'
import { resolveSettings } from 'circuit'
import { sourceOf, splitSource } from 'circuit'
import { trayMembers } from 'circuit'
import { WORKSHOP_INPUT, WORKSHOP_OUTPUT } from "./workshop-terminals.js"

export const WORKSHOP_KEY = 'games.workshop.v2'
export const isWorkshopType = (type) => typeof type === 'string' && type.startsWith('user_')
export const usesWorkshop = (board) => Array.isArray(board?.nodes) && board.nodes.some(({ type }) => isWorkshopType(type))
const empty = () => ({ parts: {}, published: {}, featured: {}, drafts: {} })

export function loadWorkshop(storage) {
  try {
    const value = JSON.parse(storage.getItem(WORKSHOP_KEY))
    return value?.parts && value?.published && value?.featured ? { ...value, drafts: value.drafts ?? {} } : empty()
  } catch {
    return empty()
  }
}

/** Publish a snapshot. Auto upgrades use an explicit, stable lineage, never the displayed name. */
export function publishWorkshop(library, part, { id, lineage = null, rank = 0, replaces = [] }) {
  if (lineage && library.published[lineage] === null) return library
  const previous = lineage && library.parts[library.published[lineage]]
  if (previous && (previous.rank > rank || (previous.rank === rank
    && JSON.stringify(previous.graph) === JSON.stringify(part.graph)))) return library
  return {
    ...library,
    parts: { ...library.parts, [id]: { ...part, id, lineage, rank } },
    published: lineage ? {
      ...library.published, ...Object.fromEntries(replaces.map((old) => [old, null])), [lineage]: id,
    } : library.published,
  }
}

export function featureWorkshop(library, tray, id, enabled) {
  if (library.parts[id]?.deleted) return library
  const featured = new Set(library.featured[tray])
  if (enabled) featured.add(id)
  else featured.delete(id)
  return { ...library, featured: { ...library.featured, [tray]: [...featured] } }
}

// Updating a player's presentation never changes the executable snapshot or its identity.
export function configureWorkshop(library, id, { name, description, labels }) {
  const part = library.parts[id]
  if (!part || part.lineage || part.deleted) return library
  return { ...library, parts: { ...library.parts, [id]: { ...part, name, description, labels } } }
}

/** Remove a hand-built part from the catalogue while retaining its immutable version for existing boards. */
export function removeWorkshopPart(library, id) {
  if (!Object.hasOwn(library.parts, id)) return library
  const part = library.parts[id]
  if (part.lineage || part.deleted) return library
  const featured = Object.fromEntries(Object.entries(library.featured)
    .map(([tray, ids]) => [tray, ids.filter((featuredId) => featuredId !== id)])
    .filter(([, ids]) => ids.length))
  return { ...library, parts: { ...library.parts, [id]: { ...part, deleted: true } }, featured }
}

/** Keep a tray's unfinished board, or nothing once it is cleared. */
export function draftWorkshop(library, tray, draft) {
  const { [tray]: _gone, ...drafts } = library.drafts
  return { ...library, drafts: draft ? { ...drafts, [tray]: draft } : drafts }
}

export const workshopEntries = (library) => Object.values(library.parts)
  .filter(({ id, lineage, deleted }) => !deleted && (!lineage || library.published[lineage] === id))

export const trayTypes = (trays, name) => new Set(trayMembers(trays[name]))
export const trayKey = (game, name) => JSON.stringify([game, name])
export const workshopInTray = (part, tray, types) => part.tray === tray
  || ((!part.tray || JSON.parse(part.tray)[0] !== JSON.parse(tray)[0]) && part.requirements.every(({ type }) => types.has(type)))

/** Identify a qualified capability and its executable declaration. */
export function workshopIdentity(definitions, type) {
  const definition = definitions?.parts?.[type]
  if (!definition) return canonicalJson([type, null])
  const { op, nulls, inputs, outputs, outputType, regions, checks } = operationPart(definition)
  // Resolve catalog references before comparing the settings used by the circuit.
  const settings = resolveSettings(definition).map((setting) => {
    const { key, control, optional, integer, min, max, options, from } = setting
    return { key, control, default: defaultOf(setting), optional, integer, min, max,
      options: options?.map(({ value }) => value), from }
  })
  return canonicalJson([type, {
    op, nulls, outputType, settings,
    inputs: inputs?.map(({ name, type, optional }) => [name, type, optional]),
    outputs: outputs?.map(({ name }) => name),
    regions: regions?.map(({ name, opens, closes, gives, when }) => [name, opens, closes, gives, when]),
    checks: checks?.map(({ holds }) => holds),
  }])
}

/** Snapshot the board's executable interface, including nested implementations and their base requirements.
 *  `names` ({ inputs, outputs } by ref) and `order` (input refs) are the interface the workshop page shows. */
export function captureWorkshop(graph, options) {
  let nextChild = 0
  // Why a board cannot be kept (options.why receives it): `loop` a part inside itself, `closed` a part whose board
  // cannot be opened, `ports` a part whose board's ends differ from its own, `unknown` a part this game does not have,
  // `unwired` an output nothing reaches.
  const fail = (reason, node) => {
    options.why?.({ reason, node: node?.id ?? null, type: node?.type ?? null })
    return null
  }
  const gather = (board, parts, open, face, ancestry) => {
    const sourcePins = new Map()
    const nodes = [], requirements = [], children = {}, nestedTerminals = new Set()
    const inputSignals = Object.create(null)
    const sourceNodes = new Map(board.nodes.filter((node) => parts.role(node) === 'source').map((node) => [node.id, node]))
    const taken = new Set(board.nodes.map(({ id }) => id))
    const labels = new Set()
    const read = new Set(board.wires.map(({ from }) => from))
    for (const ref of [...(face?.order ?? []), ...read]) {
      const [id, key] = splitSource(ref)
      const from = sourceNodes.get(id)
      if (!from || !read.has(ref) || sourcePins.has(ref)) continue
      const base = key == null ? from.params?.name ?? id : key
      let port = face?.input?.(base, ref) ?? base
      const prefix = port
      for (let suffix = 2; labels.has(port); suffix += 1) port = `${prefix}_${suffix}`
      labels.add(port)
      if (parts.signalOf && from.type !== WORKSHOP_INPUT) inputSignals[port] = parts.signalOf(board, ref)
      let pin = `pin_${sourcePins.size + 1}`
      while (taken.has(pin)) pin += '_'
      taken.add(pin)
      sourcePins.set(ref, { id: pin, type: WORKSHOP_INPUT, x: from.x, y: (from.y ?? 40) + sourcePins.size * 35, params: { name: port } })
    }
    const wires = board.wires.map((wire) => sourcePins.has(wire.from) ? { ...wire, from: sourceOf(sourcePins.get(wire.from).id) } : wire)
    for (const node of board.nodes) {
      if (parts.role(node) === 'source') continue
      if (parts.role(node) === 'sink') {
        nodes.push({ ...node, params: { ...node.params, name: face?.output?.(node.id) ?? node.params?.name ?? node.id } })
        continue
      }
      const own = Object.hasOwn(options.book.parts, node.type) && options.book.parts[node.type]
      if (own) {
        requirements.push(...own.requirements)
        for (const type of own.terminals) nestedTerminals.add(type)
        nodes.push(node)
      } else if (parts.packed?.(node) || options.needsSnapshot?.(node.type)) {
        if (ancestry.has(node.type)) return fail('loop', node)
        const opened = open?.(node)
        if (!opened) return fail('closed', node)
        const inputs = parts.inputs(node)
        const outputs = parts.outputs(node)?.map(({ key }) => key).filter((key) => key != null)
        const index = opened.level?.ports?.map(({ sensor, input }) => sensor ?? input)
        // The board's inputs in their order (a proof's premises, p and q, feed the part's p0 and p1 in turn), for a
        // part whose ports neither share the board's names nor list them (opened.level.ports).
        const sources = opened.circuit.nodes.filter((n) => opened.parts.role(n) === 'source').map((n) => n.params?.name ?? n.id)
        const named = (name) => {
          if (inputs.includes(name)) return name
          const at = index?.indexOf(name) ?? -1
          if (at >= 0) return inputs[at]
          if (inputs.length === 1) return inputs[0]
          const place = sources.length === inputs.length ? sources.indexOf(name) : -1
          return place >= 0 ? inputs[place] : name
        }
        const child = gather(opened.circuit, opened.parts, opened.open, { input: named }, new Set([...ancestry, node.type]))
        if (!child || child.inputs.some((name) => !inputs.includes(name))
          || (outputs?.length ? outputs.join() !== child.outputs.join() : child.outputs.length !== 1)) return child ? fail('ports', node) : null
        const id = `${options.scope}_${++nextChild}`
        children[id] = { ...child, inputs, name: parts.label(node), description: '', original: { type: node.type, params: node.params ?? {} } }
        // A course may lend a finished tool while withholding its building blocks. Keep the exact
        // snapshot for execution, but let that same offered tool satisfy its own requirements.
        const providedBy = { type: node.type, identity: options.identity(node.type), settings: node.params ?? {} }
        requirements.push(...child.requirements.map(need => ({ ...need, providedBy })))
        nodes.push({ ...node, type: id, params: {} })
      } else {
        if (isWorkshopType(node.type) || !options.resolve(node.type)) return fail('unknown', node)
        requirements.push({
          type: node.type,
          identity: options.identity(node.type),
          settings: { ...options.defaults(node.type), ...node.params },
        })
        nodes.push(node)
      }
    }
    const sinks = nodes.filter((node) => board.nodes.some((original) => original.id === node.id && parts.role(original) === 'sink'))
    if (!sinks.length || !sinks.every(({ id }) => wires.some(({ to }) => to === id))) return fail('unwired', null)
    const outputSignals = parts.signalOf ? Object.fromEntries(sinks.map((node) => [
      node.params.name, parts.signalOf(board, board.wires.find(({ to }) => to === node.id).from),
    ])) : {}
    const terminals = new Set([...sinks.map(({ type }) => type), ...nestedTerminals, ...Object.values(children).flatMap((child) => child.terminals)])
    return {
      inputSignals, outputSignals, children, terminals: [...terminals],
      inputs: [...sourcePins.values()].map((node) => node.params.name),
      outputs: sinks.map((node) => node.params.name),
      graph: { nodes: [...sourcePins.values(), ...nodes], wires },
      requirements: [...new Map(requirements.map((need) => [JSON.stringify(need), need])).values()],
    }
  }
  const { inputs = {}, outputs = {} } = options.names ?? {}
  const face = { order: options.order, input: (_base, ref) => inputs[ref], output: (id) => outputs[id] }
  const captured = gather(graph, options.parts, options.open, face, new Set())
  if (!captured) return null
  return JSON.parse(JSON.stringify({ ...captured, id: options.scope, name: options.name, description: options.description, tray: options.tray, rewardType: options.rewardType }))
}

export function workshopCompatible(part, { identity, resolve }) {
  return Array.isArray(part?.requirements) && Array.isArray(part.terminals)
    && part.requirements.every(({ type, identity: signature }) =>
    Boolean(resolve(type)) && identity(type) === signature)
    && part.terminals.every((type) => (type === WORKSHOP_OUTPUT || Boolean(resolve(type))))
}

export function workshopAvailable(part, context) {
  const { types, has, allows, controls, identity } = context
  const held = ({ type, settings }) => {
    if (!types.has(type) || !allows(type, settings)) return false
    const card = has.definition?.(type)
    return Object.entries(settings).every(([key, value]) => {
      // Fixed settings must match the current stage. Some games supply a task's choices directly.
      const setting = card?.setting?.[key]
      if (setting?.fixed) return sameJson(value, defaultOf(setting))
      if (!setting && controls?.(type, settings).some(control => control.key === key)) return true
      return has(type, key) && has(type, key, String(value))
    })
  }
  return workshopCompatible(part, context) && part.requirements.every(need => held(need) ||
    (need.providedBy && identity(need.providedBy.type) === need.providedBy.identity && held(need.providedBy)))
}

export function workshopDefinitions(library) {
  const entries = new Map()
  const visit = (parts) => {
    for (const [id, part] of Object.entries(parts)) {
      entries.set(id, part)
      visit(part.children ?? {})
    }
  }
  visit(library.parts)
  return entries
}

/** The same packed runner is used for a manually saved board and a published reward. */
export function workshopParts(library, resolve, { pack = packed } = {}) {
  const definitions = new Map()
  const entries = workshopDefinitions(library)
  const partOf = (type) => {
    if (type === WORKSHOP_INPUT) return input
    if (type === WORKSHOP_OUTPUT) return output
    if (!entries.has(type)) return resolve(type)
    if (!definitions.has(type)) {
      const { graph, inputs, outputs, name, description } = entries.get(type)
      definitions.set(type, pack({
        circuit: withBoardRuntime(graph, () => partOf), inputs, outputs,
        name, desc: description, anySize: true,
      }))
    }
    return definitions.get(type)
  }
  return Object.assign(partOf, { definition: (type) => entries.get(type), nodes: board => workshopNodes(board, partOf) })
}

const input = source()
const output = sink()
export const workshopInput = (node) => node.type === WORKSHOP_INPUT

/** Count a player wrapper by its constituent nodes when a challenge scores the board. */
export function workshopNodes(graph, resolve, path = []) {
  return graph.nodes.flatMap((node) => {
    const part = resolve?.definition(node.type)
    if (part) return workshopNodes(part.graph, resolve, [...path, node.id])
    return workshopInput(node) || node.type === WORKSHOP_OUTPUT ? [] : [{ node, path }]
  })
}
