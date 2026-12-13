const LIMIT = 70

/**
 * One timeline per open assembly. Keep the immutable source boards intact, including
 * component references, regions and positions. Only committed board changes count.
 * With mergeMs = 0 each gesture is a step, even within the same millisecond.
 */
export function createAssemblyHistory(board, scope, mergeMs = 0) {
  const past = [], future = []
  let key = JSON.stringify(board)
  let lastEdit = null, separate = false, adjustment = null

  function resetGesture() {
    lastEdit = null
    separate = false
    adjustment = null
  }

  function observe(next, nextScope, now = Date.now()) {
    if (nextScope !== scope) {
      scope = nextScope
      past.length = future.length = 0
      resetGesture()
      key = JSON.stringify(next)
      board = next
      return true
    }
    if (board === next) return false
    const nextKey = JSON.stringify(next)
    if (key === nextKey) {
      board = next
      return false
    }

    // A measured layout replaces the current snapshot. In particular, measuring
    // the restored board after undo must leave the redo branch available.
    const automatic = adjustment?.from === key && adjustment.to === nextKey
    // A child can measure the newly rendered board before its parent observes it.
    if (adjustment?.from !== nextKey) adjustment = null
    if (!automatic) {
      if (separate || !mergeMs || lastEdit === null || now - lastEdit > mergeMs) {
        if (past.length === LIMIT) past.shift()
        past.push(board)
      }
      future.length = 0
      lastEdit = separate ? null : now
      separate = false
    }
    key = nextKey
    board = next
    return !automatic
  }

  function step(from, to, normalize) {
    if (!from.length) return
    const target = from.at(-1)
    const next = normalize ? normalize(target) : target
    from.pop()
    to.push(board)
    resetGesture()
    key = JSON.stringify(next)
    board = next
    return next
  }

  return {
    get scope() { return scope },
    get before() { return past.length },
    get after() { return future.length },
    observe,
    separate() { separate = true },
    adjust(next, from = board) {
      adjustment = { from: JSON.stringify(from), to: JSON.stringify(next) }
    },
    undo: (normalize) => step(past, future, normalize),
    redo: (normalize) => step(future, past, normalize),
  }
}
