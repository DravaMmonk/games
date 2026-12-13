import { useAssembly } from '../assembly/useAssembly.js'
import { NO_CARD_PORT, portOnCard } from '../../core/board/card-ports.js'
import { byId, connectWire, ends, feeding, hasPort, parsePort, unplugWire } from '../../core/board/model.js'

// Both graph surfaces adapt typed ports here. The model still owns validation
// of types, cycles, regions and individual protected preset connections.
export function useGraphAssembly(graph, parts, { locked, commit, reject, move, catalog }) {
  const submit = (next, operation) => {
    if (next.reason) {
      reject(next.reason)
      return false
    }
    if (next.graph !== graph) commit(next.graph, operation)
    return true
  }
  const connect = ({ source, target }) => submit(connectWire(graph, parts, ends(source, target)), 'connect')
  const assembly = useAssembly({
    locked,
    exists: ({ kind, key }) => (kind === 'port' ? hasPort(graph, parts, key) : !!byId(graph, key)),
    input: (key) => parsePort(key).side === 'in',
    wired: (key) => {
      const { id, port } = parsePort(key)
      return feeding(graph, id, port) != null
    },
    unplug: ({ target }) => {
      const { id, port } = parsePort(target)
      return submit(unplugWire(graph, id, port), 'unplug')
    },
    connect,
    wireCard: ({ from, id }) => wireToCard(from, id),
    move,
    catalog,
  })
  function wireToCard(from, id) {
    if (locked) return false
    const to = portOnCard(graph, parts, from, byId(graph, id))
    if (to) return submit(connectWire(graph, parts, ends(from, to)), 'connect')
    reject(NO_CARD_PORT)
    return false
  }
  return { ...assembly, wireToCard }
}
