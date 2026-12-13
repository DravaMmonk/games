import { PlayAction } from '../play/Frame.jsx'
import { createContext, useContext, useLayoutEffect } from 'react'
import { Redo2, SkipForward, Undo2 } from 'lucide-react'
import { L, tr } from './i18n.js'
import { cue } from './sound.js'
import { useWorkspaceKeys } from './useOverlay.js'
import { historyKey } from './useHistory.js'

// The run bar every level ends in, the same in every game (after 状态之图's): where the level stands (tests and resources),
// a quiet second action (clear, undo a step…), and the big Run button, which skips the animation while a run plays
// and keeps its flag when the player edits or resubmits. The level's frame puts it at the bottom right on a desktop (Workbench.jsx)
// and pinned to the bottom on a phone (Layout.jsx PhonePage). The monitor stays open for the entire run.
//
// meta: a line on where the level stands (a node)   lead: anything before it (an undo button)
// secondary: { label, icon?, onClick?, attrs? }     go: { label, busy?, pass?, pulse?, icon?, onClick?, attrs? }
// controls: [{ key, label, icon, onClick?, attrs? }] small buttons before them (step through a run, pause, go on)
// attrs are spread onto the button, so a page that handles clicks itself (data-act=…) can keep doing so.

/** Reveal a folded monitor or bring the phone results into view on submission. */
export const RunResults = createContext(null)

function EditActions({ edits }) {
  const undo = tr('撤销')
  const redo = tr('重做')
  return (
    <div className="play-history" data-silent="">
      <button type="button" aria-label={undo} title={undo} aria-keyshortcuts="Control+Z Meta+Z"
        disabled={!edits.canUndo} onClick={edits.undo}><Undo2 size={18} /></button>
      <button type="button" aria-label={redo} title={redo} aria-keyshortcuts="Control+Shift+Z Meta+Shift+Z Control+Y"
        disabled={!edits.canRedo} onClick={edits.redo}><Redo2 size={18} /></button>
    </div>
  )
}

// Hands-on tasks may show progress as the player works. Only the flag commits
// the current answer. A check returning null has advanced an intermediate stage.
function submitGoal({ ready, check, onPass, onMiss }) {
  return {
    pulse: ready,
    onClick() {
      const pass = check ? check() : ready
      if (pass === true) onPass()
      else if (pass === false) {
        cue('miss')
        onMiss?.()
      }
    },
  }
}

export default function RunDock({ meta, lead, edits, secondary, controls = [], go: action, goal, className = '' }) {
  const go = goal ? submitGoal(goal) : action
  const results = useContext(RunResults)
  const submit = go?.submit !== false
  const label = submit && !go?.busy && !go?.pass ? L({ zh: '提交验证', en: 'Submit' }) : go?.label
  useWorkspaceKeys(event => {
    if (!results || !edits || !(event.metaKey || event.ctrlKey) || event.altKey) return
    if (event.target.closest?.('input, textarea, select, [contenteditable]:not([contenteditable="false"])')) return
    historyKey(event, edits)
  })
  const setBusy = results?.setBusy
  const running = Boolean(go?.busy)
  useLayoutEffect(() => {
    if (!running || !setBusy) return
    setBusy(true)
    return () => setBusy(false)
  }, [running, setBusy])
  // A run, a step or a check brings the results into view, to watch what it gives.
  const showing = (onClick) => (event) => {
    results?.show()
    onClick?.(event)
  }
  const icon = go?.icon ?? (go?.busy && <SkipForward size={17} />)
  return (
    <div className={`run-dock ${className}`}>
      {edits && <EditActions edits={edits} />}
      {lead}
      <div className="run-meta">{meta}</div>
      {controls.map((c) => (
        <button key={c.key} type="button" className="run-ctl" onClick={showing(c.onClick)} aria-label={c.label} title={c.label} {...c.attrs}>{c.icon}<span>{c.label}</span></button>
      ))}
      {secondary && (
        <button type="button" className="run-sec" onClick={secondary.onClick} aria-label={secondary.label} title={secondary.label} {...secondary.attrs}>{secondary.icon}<span>{secondary.label}</span></button>
      )}
      {go && (
        <PlayAction submit={submit} className={go.pulse ? 'run-go is-pulse' : 'run-go'}
          icon={icon} label={label} busy={go.busy} pass={go.pass}
          title={label} aria-label={label}
          onClick={go.onClick && showing(go.onClick)} {...go.attrs} />
      )}
    </div>
  )
}
