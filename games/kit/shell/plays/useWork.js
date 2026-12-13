import { useState } from 'react'
import { useHistory } from '../useHistory.js'
import { judgeFor } from '../../engine/plays.js'
import { useCheckOnce } from '../useCheckOnce.js'
import { useRunHistory } from '../useLevelRuns.js'

/** Keep the editor's work as local state and let the play encode its saved form. */
export function useSavedWork(screen, { read, write }) {
  const { saved, save, solve } = screen
  const [work, setWork] = useState(() => read(saved))
  const history = useRunHistory(screen, work)
  const change = (next) => {
    setWork(next)
    save(write(next))
  }
  return { work, change, history, finish: (result, checked = work) => solve(result, write(checked)) }
}

/** A first-failure judge presented as a one-shot verdict. */
export function inspectWork(play, judge) {
  const check = judgeFor(play, judge)
  return (work) => {
    const failure = check(work)
    return { pass: !failure, failure }
  }
}

/** Check the saved work once, and clear that verdict whenever the work changes. */
export function useCheckedWork(screen, storage, inspect, result) {
  const { work, change, history, finish } = useSavedWork(screen, storage)
  const { verdict, check, reset } = useCheckOnce(history, () => inspect(work), ({ pass }, checked = work) => {
    if (pass) finish(result?.(checked), checked)
  })
  // The same commit path is used by an edit, undo and redo. An old result
  // must never survive a change of answer, including a keyboard shortcut.
  const commit = next => {
    change(next)
    reset()
  }
  const editable = storage.undo !== false
  const edits = useHistory(editable ? work : null, commit, screen.level.id, 0)
  return { work, verdict, check, change: commit, edits: editable ? edits : null }
}
