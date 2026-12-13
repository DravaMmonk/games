import { keepLocked } from '../../core/board/presets.js'
import { cue } from 'kernel/view'
import { useAssemblyHistory } from '../assembly/useAssemblyHistory.js'

/** Keep structural edits distinct even when two gestures happen in quick succession.
 * Consecutive edits to a parameter, such as dragging a slider, can still coalesce. */
export function useCircuitEdits(graph, onChange, scope) {
  const history = useAssemblyHistory(graph, (next) => {
    cue('undo')
    onChange(next, {})
  }, scope, { mergeMs: 700, normalize: (next) => keepLocked(graph, next) })
  function change(proposed, { automatic = false, ...options } = {}) {
    const next = keepLocked(graph, proposed)
    if (automatic) history.adjust(next)
    else if (next !== graph) {
      const delta = next.nodes.length - graph.nodes.length
      const rewired = next.wires !== graph.wires && JSON.stringify(next.wires) !== JSON.stringify(graph.wires)
      if (options.keep || delta || rewired) history.separate()
      if (!options.keep) {
        const removing = delta < 0 || next.wires.length < graph.wires.length
        cue(removing ? 'undo' : delta ? 'place' : rewired ? 'connect' : 'tap')
      }
    }
    onChange(next, options)
  }
  return { change, history }
}
