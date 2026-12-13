import { splitSource } from "../wire-source.js"
import { layoutOrder } from "./layout.js"
import { frameId, frameTree, regionAddress, regionsOf } from "./regions.js"

// Read-only chips share the same direct leads as the editable board.
// Order each scope from sources through its parts to the sinks. Leads
// crossing a row do not occupy extra columns.
const mean = (values) => values.reduce((a, b) => a + b, 0) / values.length

export function schematic(graph, parts) {
  const tree = frameTree(graph.nodes)
  const regionOf = (id) => tree.node(id)?.in ?? null
  const hasRegion = (id, name) => regionsOf(parts, tree.node(id)).some((region) => region.name === name)
  const role = (n) => parts.role(n)

  // Each wire as legs, one per scope it runs in, outermost first: from a node there (or the scope's top edge) to a
  // node there (or its bottom edge).
  const legsOf = (w) => {
    const [src, key] = splitSource(w.from)
    const start = key !== null && hasRegion(src, key) ? { scope: regionAddress(src, key) } : { scope: regionOf(src), id: src }
    const end = hasRegion(w.to, w.port) ? { scope: regionAddress(w.to, w.port) } : { scope: regionOf(w.to), id: w.to }
    const parents = tree.ancestors(end.scope)
    if (!parents) return []
    const path = [null, ...parents]
    const first = path.indexOf(start.scope)
    if (first < 0) return []
    const scopes = path.slice(first)
    return scopes.map((scope, k) => ({ scope, a: k === 0 ? start.id : undefined, b: k === scopes.length - 1 ? end.id : frameId(scopes[k + 1]) }))
  }
  const legs = graph.wires.map(legsOf)

  const plans = new Map()
  const plan = (scope) => {
    if (plans.has(scope)) return plans.get(scope)
    const here = graph.nodes.filter((n) => (n.in ?? null) === scope)
    const ends = (kind) => (scope === null ? here.filter((n) => role(n) === kind) : [])
    const [sources, sinks] = [ends('source'), ends('sink')]
    const steps = here.filter((n) => !sources.includes(n) && !sinks.includes(n))
    const inner = new Set(steps.map((n) => n.id))
    const edges = legs.flat().filter((l) => l.scope === scope && inner.has(l.a) && inner.has(l.b) && l.a !== l.b).map((l) => ({ from: l.a, to: l.b }))
    const depth = new Map()
    for (const n of layoutOrder(steps, edges)) depth.set(n.id, Math.max(0, ...edges.filter((e) => e.to === n.id && depth.has(e.from)).map((e) => depth.get(e.from) + 1)))
    // A part that reads nothing (a constant) sits just above the first part that reads it.
    for (const n of steps) {
      const readers = edges.filter((e) => e.from === n.id).map((e) => depth.get(e.to))
      if (!graph.wires.some((w) => w.to === n.id) && readers.length) depth.set(n.id, Math.max(0, Math.min(...readers) - 1))
    }
    const rows = []
    if (sources.length) rows.push(sources.map((n) => ({ id: n.id })))
    const first = rows.length
    for (const n of steps) (rows[first + depth.get(n.id)] ??= []).push({ id: n.id })
    for (let k = first; k < rows.length; k++) rows[k] ??= []
    if (sinks.length) rows.push(sinks.map((n) => ({ id: n.id })))
    const rowOf = new Map(rows.flatMap((row, k) => row.map((item) => [item.id, k])))
    const made = { rows, rowOf, links: [] }
    plans.set(scope, made)
    return made
  }

  for (const { scope, a, b } of legs.flat()) {
    if (a === undefined || b === undefined) continue
    const { rowOf, links } = plan(scope)
    if (rowOf.get(a) < rowOf.get(b)) links.push([a, b])
  }

  // Fewer crossings: each row in the order of what it is wired to in the row above, then below, then above again.
  for (const { rows, links } of plans.values()) {
    const at = new Map()
    const place = (row) => row.forEach((item, k) => at.set(item.id, (k + 0.5) / row.length))
    rows.forEach(place)
    const settle = (row, side) => {
      const want = new Map(row.map((item) => {
        const near = links.filter((l) => l[side] === item.id).map((l) => at.get(l[1 - side]))
        return [item, near.length ? mean(near) : at.get(item.id)]
      }))
      row.sort((p, q) => want.get(p) - want.get(q))
      place(row)
    }
    for (let k = 1; k < rows.length; k++) settle(rows[k], 1)
    for (let k = rows.length - 2; k >= 0; k--) settle(rows[k], 0)
    for (let k = 1; k < rows.length; k++) settle(rows[k], 1)
  }

  return { rows: (scope = null) => plan(scope).rows }
}
