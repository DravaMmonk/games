// Single selection for every assembly surface. Ports are stable keys, never
// screen positions. The course adapter owns signal types and preset constraints.
export function assemblyAction(focus, event, ports) {
  const { type, value } = event
  const pick = (kind, key) => ({ focus: key == null ? null : { kind, key } })
  const command = (op, args) => ({ focus: null, op, ...args })
  const port = focus?.kind === 'port' ? focus.key : null
  const part = focus?.kind === 'part' ? focus.key : null
  if (type === 'part') {
    if (port != null) return command('wireCard', { from: port, id: value })
    return pick('part', part === value ? null : value)
  }
  if (type === 'toggleMove' && part != null) return { focus: { ...focus, moving: !focus.moving } }
  if (type === 'slot') {
    if (part != null) return focus.moving ? command('move', { id: part, slot: value }) : { focus: null }
    return command('catalog', { slot: value })
  }
  if (type === 'port' || type === 'lead') {
    const from = type === 'lead' ? event.from : port
    const input = ports.input(value)
    if (from != null && ports.input(from) !== input) {
      return command('connect', input ? { source: from, target: value } : { source: value, target: from })
    }
    // A cancelled drag must never become a tap on the destination.
    if (type === 'lead') return pick(null, null)
    if (input && ports.wired(value)) return command('unplug', { target: value })
    return pick('port', from === value ? null : value)
  }
  return pick(null, null)
}

// Rejected edits (locked presets, incompatible ports, cycles) keep the first
// endpoint available for a retry. A successful edit always releases it.
export function applyAssembly(focus, event, adapter) {
  if (adapter.locked) return null
  const next = assemblyAction(focus, event, adapter)
  if (next.op && adapter[next.op](next) === false) return focus
  return next.focus
}
