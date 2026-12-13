import { useLayoutEffect, useReducer, useRef } from 'react'
import { createAssemblyHistory } from '../../core/board/history.js'

/** Observe the saved board, so imports and compound edits travel through the same
 * history as gestures. The host owns sound, persistence and verification state. */
export function useAssemblyHistory(board, restore, scope, { mergeMs = 0, normalize } = {}) {
  const ref = useRef(null)
  ref.current ??= createAssemblyHistory(board, scope, mergeMs)
  const history = ref.current
  const [, refresh] = useReducer((n) => n + 1, 0)
  useLayoutEffect(() => {
    if (history.observe(board, scope)) refresh()
  }, [board, scope, history])

  function step(move) {
    if (scope !== history.scope) return
    const next = move(normalize)
    if (next === undefined) return
    restore(next)
    refresh()
  }
  const before = history.scope === scope ? history.before : 0
  const after = history.scope === scope ? history.after : 0
  return {
    before, after, canUndo: before > 0, canRedo: after > 0,
    undo: () => step(history.undo), redo: () => step(history.redo),
    separate: () => { if (scope === history.scope) history.separate() },
    adjust: (next) => { if (scope === history.scope) history.adjust(next, board) },
  }
}
