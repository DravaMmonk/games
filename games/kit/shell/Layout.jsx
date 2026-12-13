import FloatingConsole from '../play/FloatingConsole.jsx'
import { createPortal } from 'react-dom'
import { HintDialog, PlayDock, MissionActions, LevelHint } from '../play/Frame.jsx'
import { usePanelScroll } from '../play/usePanelScroll.js'
import AssemblyMission, { useMissionText } from './AssemblyMission.jsx'
import { T as catalogText } from 'kernel/words'
import { useContext, useEffect, useMemo, useRef, useState } from 'react'
import { Waves, ChevronDown, Lightbulb } from 'lucide-react'
import { L, tr } from './i18n.js'
import { Markup } from './Markup.jsx'
import { FormulaText } from './FormulaText.jsx'
import { RunResults } from './RunDock.jsx'
import { useEdit, useMark } from './edit.js'
import { AddMark } from './EditMarks.jsx'
import { default as Workbench } from './Workbench.jsx'
import { TASK_BOARD_SECTIONS } from '../engine/plays.js'

// The level screen's frame on a phone (PhonePage; on a desktop, Workbench.jsx), and what goes in it in every game:
// the brief, the text it is written in.

/** A level's text with its markup (Markup.jsx). `mark`: the props marking it as a field of the content while the
 *  studio edits (edit.js). */
export function Text({ as: Tag = 'p', className, text, onClick, mark = {}, sentences = true }) {
  return <Tag className={className} onClick={onClick} {...mark}><Markup text={text ?? ''} sentences={sentences} /></Tag>
}

export function TaskStatements({ lines = [] }) {
  return lines.map((line, k) => (
    <p key={k} className="task-statement">
      {line.label && <>{L(line.label)} </>}
      {line.formula ? <FormulaText text={line.formula} /> : <b><Markup text={line.text} /></b>}
    </p>
  ))
}

/** A level whose stage is the same on both: the phone page or the desktop workbench (a stage that scrolls), each given
 * the rest of the props it takes. */
export function Level({ phone, stage, ...props }) {
  return phone ? <PhonePage {...props}>{stage}</PhonePage> : <Workbench {...props} stage={stage} scroll />
}

// Navigation and task share the top edge. The monitor and dock sit together
// below the workspace; opening results never changes the player's board selection.
export function PhonePage({ feedback, onShowResults, monitorControl, rootRef, scrollRef, onScroll, className = '', brief, taskNav, tests, children, tools, results, dock }) {
  const own = useRef(null)
  const scroller = scrollRef ?? own
  const body = useRef(null)
  const [busy, setBusy] = useState(false)
  const panels = usePanelScroll({
    scrollRef: scroller, enabled: true, busy, floating: true, hasTray: Boolean(tools), hasMonitor: Boolean(results || tests), hasTask: Boolean(brief || taskNav),
  })
  const { showMonitor } = panels
  const shown = useMemo(() => ({
    setBusy,
    show() {
      onShowResults?.()
      showMonitor()
      if (body.current) body.current.scrollTop = 0
    },
  }), [onShowResults, showMonitor])
  const submit = dock && <div className="run-foot"><RunResults.Provider value={shown}>{dock}</RunResults.Provider></div>
  const monitor = (results || tests) && (
    <section className="pl-results" aria-label={monitorControl?.label ?? tr('结果')} data-running={busy || undefined}>
      {tests && (
        <div className="monitor-head" onClickCapture={event => {
          if (event.target.closest('.pb-test,.reading-stepper button') && body.current) body.current.scrollTop = 0
        }}>
          <Waves className="monitor-waves" size={22} aria-label={L({zh:'监视',en:'Monitor'})}/>
          {tests}
        </div>
      )}
      {results && <div ref={body} className="monitor-body">{results}</div>}
    </section>
  )
  return (
    <div ref={rootRef} className={`level-phone play-phone ${className}`}>
      <div ref={scroller} className="pl-scroll" onScroll={onScroll}>
        <AssemblyMission panels={panels} brief={brief} taskNav={taskNav}/>
        {children}
      </div>
      {(monitor || tools || submit || feedback) && (
        <FloatingConsole panels={panels} feedback={feedback} tray={tools && <PlayDock className="assembly-rail">{tools}</PlayDock>}
          monitor={monitor} monitorControl={monitorControl} busy={busy} action={submit} translate={L} />
      )}
    </div>
  )
}

/** The task on a phone, the same in every game: a card headed 任务 that folds away to leave room for the level. */
export function TaskCard({ children }) {
  const [open, setOpen] = useState(true)
  return (
    <section className={`task-card ${open ? 'is-open' : ''}`}>
      <button type="button" className="task-toggle" onClick={() => setOpen(!open)} aria-expanded={open}>
        <span>{tr('任务')}</span>
        <ChevronDown size={16} />
      </button>
      {open && <div className="task-body">{children}</div>}
    </section>
  )
}

/**
 * The play selects the task board's content. Task switching and skipping remain available regardless of its content.
 * Hints open one at a time. On phones, the surrounding page supplies the level title.
 */
export function Brief({ game, level, sections = TASK_BOARD_SECTIONS, text, tip, hint, statement, readouts, children }) {
  const [shown, setShown] = useState(1)
  const [showHint, setShowHint] = useState(false)
  const edit = useEdit()
  const mark = useMark()
  const live = useMissionText()
  const body = live('brief', text ?? level.brief)
  hint = live('hint', hint)
  tip = live('tip', tip)
  const many = Array.isArray(body)
  const paragraphs = (many ? body : [body]).filter(Boolean)
  const hints = (Array.isArray(hint) ? hint : [hint]).filter(Boolean)
  const hintAt = (k) => (Array.isArray(hint) ? `hint[${k}]` : 'hint')
  const actions = useContext(MissionActions)
  const phone = actions !== undefined
  const hintAction = edit?.local ? mark(hintAt(0)) : { onClick: () => setShowHint(true) }
  const inline = sections.includes('title') && sections.includes('hints')
  const toggle = (!edit || edit.local) && hints.length > 0 && (
    <button className="hint-toggle" type="button" aria-haspopup="dialog" aria-label={tr('提示')}
      title={tr('提示')} {...hintAction}>
      <Lightbulb size={16} aria-hidden="true" /><span>{tr('提示')}</span>
    </button>
  )
  return (
    <>
      {actions && toggle && sections.includes('hints') && createPortal(<LevelHint label={tr('提示')} {...hintAction} />, actions)}
      {!phone && sections.includes('title') && (
        <header className="brief-head">
          <span className="brief-id">{game.levelLabel(level)}</span>
          <h1 {...mark('title', 'level')}><Markup text={live('title', level.title)} /></h1>
          {inline && toggle}
        </header>
      )}
      {sections.includes('brief') && paragraphs.map((p, k) => <Text key={k} className="brief-text" text={p} sentences mark={mark(many ? `brief[${k}]` : 'brief')} />)}
      {sections.includes('tip') && tip && <Text className="brief-tip" text={tip} mark={mark('tip')} />}
      {sections.includes('hints') && edit && !edit.local && (
        <div className="hint-block">
          {hints.map((h, k) => <Text key={k} className="hint" text={h} mark={mark(hintAt(k))} />)}
          <AddMark at="hint" label={catalogText("提示", {}, "layout")} />
        </div>
      )}
      {!phone && sections.includes('hints') && !inline && toggle}
      {showHint && !edit && <HintDialog hints={hints.map((h,k)=><Markup key={k} text={h} />)}
        close={() => setShowHint(false)} count={shown} reveal={setShown}
        labels={{title:tr('提示'),close:tr('关闭'),next:L({zh:'再看一条',en:'Next hint'}),back:L({zh:'回去试试',en:'Back to task'})}} />}
      {sections.includes('statement') && statement}
      {sections.includes('readouts') && readouts}
      {sections.includes('extras') && children}
    </>
  )
}

export { default as TaskNavigation } from './TaskNavigation.jsx'

// A play area's first block (its main visual) is pinned at the top of the phone page while the rest scrolls, but
// only when it fits in a little over half the screen; a taller one would hide its own controls.
export function PinnedPlay({ children, first = '.bk > .bk-split > :first-child' }) {
  const box = useRef(null)
  const [pinned, setPinned] = useState(false)
  useEffect(() => {
    const el = box.current
    const check = () => {
      const block = el?.querySelector(first)
      setPinned(Boolean(block) && block.scrollHeight <= window.innerHeight * 0.56)
    }
    const observer = new ResizeObserver(() => requestAnimationFrame(check))
    observer.observe(el)
    return () => observer.disconnect()
  }, [first])
  return <div ref={box} className={`pl-play ${pinned ? 'is-pinned' : ''}`}>{children}</div>
}
