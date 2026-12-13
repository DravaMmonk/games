import { useRef } from 'react'
import { TreeEditor } from 'sentence/view'
import { T } from 'kernel/words'
import { RunDock, checkAction, PlayLayout, inspectWork, useCheckedWork } from 'kernel/view'
import BoardStage from './BoardStage.jsx'

/** One sentence built in place: its strip stands in the conclusion's row, the tray of cards under the rows. */
export default function SentenceBoard({ screen, resource, play }) {
  const { level: entry } = screen
  const { work: tree, verdict, check, change } = useCheckedWork(screen, {
    undo: false, // TreeEditor owns structural undo and its keyboard shortcuts.
    read: (saved) => saved?.tree ?? resource.initial ?? null,
    write: (tree) => ({ tree }),
  }, inspectWork(play, resource.judge))
  const editor = useRef(null)
  const stage = (
    <TreeEditor
      ref={editor} tree={tree} onChange={change} chips={resource.chips(tree)} language={resource.language} scope={`${entry.id}:${entry.source.task}`}
      layout={({ tools, strip, note, chips }) => (
        <BoardStage
          className={play.stage} say={resource.prompt}
          rows={{ className: 'lg-rule-table', rows: [{ name: T('逻辑语言'), head: true, slots: [{ live: strip }] }] }}
          workspace={<div className="lg-tray">{tools}{note}{chips}</div>}
        />
      )}
    />
  )
  const dock = <RunDock go={checkAction(() => {
    editor.current?.clearSelection()
    check()
  }, verdict?.pass)} />
  return <PlayLayout screen={screen} play={play} stage={stage} dock={dock} />
}
