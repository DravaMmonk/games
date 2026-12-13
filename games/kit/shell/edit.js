// In-game authoring and Studio use the same marks on the actual playing surface.
// Only an active author supplies handlers. A mark describes what the player sees
// (level title, task hint, test or intro page), never a file name or storage key.
// Each adapter maps its path and level/task scope to a content field. A plus
// control requests insertion in the same list. See play/developer/runtime.js.
import { createContext, useContext } from 'react'
import { tr } from './i18n.js'

/** { level, task, picked: { at, scope, task } | null, pick(mark), add(mark), start({ port, view }) } while the author
 * edits, else null (start: the view a task port's value starts in, ../views/choice.js). */
export const EditContext = createContext(null)

export const useEdit = () => useContext(EditContext)

// The field picked, as the editor reports it: a mark (its scope null when the level is no list of tasks, so either fits).
export const same = (edit, at, scope) => edit.picked?.at === at && (edit.picked.scope == null || (edit.picked.scope === scope && (scope === 'level' || edit.picked.task === edit.task)))

/**
 * The props that mark an element as field `at` (in `scope`): a click picks it (after `also`, what a click does anyway,
 * such as showing a test), and the one picked is drawn so. Inactive during ordinary play.
 */
export function useMark() {
  const edit = useEdit()
  return (at, scope = 'task', also = null) => {
    if (!edit) return {}
    const pick = (e) => {
      e.preventDefault()
      e.stopPropagation()
      also?.()
      edit.pick({ at, scope })
    }
    return {
      'data-edit': at,
      ...(same(edit, at, scope) && { 'data-picked': '' }),
      onClickCapture: pick,
      title: tr("改 {at}", {at}),
    }
  }
}

/**
 * The props that mark an element as a field of a file of the game other than a level — `file` 'game' (game.json) or
 * 'glossary' — at `path` (the glossary's entries go by id: ['entries', id, …]): a click picks it, the one picked is
 * drawn so. `authoring` is the active editor, if any.
 */
export function fileMark(authoring, file, path) {
  if (!authoring?.pickFile) return {}
  const key = JSON.stringify(path)
  return {
    'data-edit': `${file}:${path.join('.')}`,
    ...(authoring.picked?.file === file && authoring.picked.path === key && { 'data-picked': '' }),
    onClickCapture: (e) => {
      e.preventDefault()
      e.stopPropagation()
      authoring.pickFile(file, path)
    },
  }
}
