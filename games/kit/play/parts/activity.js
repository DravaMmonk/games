// Icons use only the current connections and visible playback state.
export function partActivity(edges, { running = false, active, passed = false, errorAt } = {}) {
  const connected = new Set()
  for (const [from, to] of edges) {
    connected.add(from)
    connected.add(to)
  }
  return (id, selected = false) => {
    if (errorAt?.(id)) return 'error'
    if (running && (active === id || (active == null && connected.has(id)))) return 'running'
    if (selected) return 'selected'
    if (!connected.has(id)) return 'idle'
    return passed && !running ? 'pass' : 'connected'
  }
}
