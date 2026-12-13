import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Check, ChevronDown, ChevronRight, Lock, Pencil, SkipForward } from 'lucide-react'
import { T as catalogText } from 'kernel/words'
import { PlayDialog, focusChoice } from '../play/Frame.jsx'
import { useMissionText } from './AssemblyMission.jsx'
import { useEdit, useMark } from './edit.js'
import { AddMark } from './EditMarks.jsx'
import { L, tr } from './i18n.js'
import { Markup } from './Markup.jsx'
import './task-navigation.css'

export default function TaskNavigation({ level }) {
  const edit = useEdit()
  const { steps, skipLevel } = level
  const studio = edit && !edit.local
  const multiple = steps?.names.length > 1
  const optional =
    multiple && !edit && steps.skip && steps.optional?.[steps.at] && !steps.passed[steps.at] && steps.open[steps.at + 1]
  if (!multiple && !studio && (!skipLevel || edit)) return null
  return (
    <nav className="task-navigation task-path" aria-label={tr('任务导航')}>
      {(multiple || (studio && steps)) && <TaskSteps key={level.id} steps={steps} />}
      {studio && <AddMark at="tasks" scope="level" label={catalogText('任务', {}, 'layout')} />}
      {optional && <Skip label={tr('跳过此任务')} onClick={() => steps.skip(steps.at)} />}
      {!edit && skipLevel && <Skip label={tr('跳过此关')} onClick={skipLevel} />}
    </nav>
  )
}

function Skip({ label, onClick }) {
  return (
    <button type="button" className="task-skip" title={label} aria-label={label} onClick={onClick}>
      <SkipForward size={16} aria-hidden="true" />
      {label}
    </button>
  )
}

function TaskName({ steps, at }) {
  const live = useMissionText()
  const name = at === steps.at ? live('step', steps.names[at]) : steps.names[at]
  return (
    <>
      <span className="task-name">{name ? <Markup text={name} /> : tr('任务 {k}', { k: at + 1 })}</span>
      {steps.optional?.[at] && <small>{tr('可选')}</small>}
    </>
  )
}

// One stable control in the brief regardless of the number or length of task names.
// The complete list always has room to show why an item is unavailable.
function TaskSteps({ steps }) {
  const edit = useEdit()
  const mark = useMark()
  const list = useRef(null)
  const [choosing, setChoosing] = useState(false)
  const [blocked, setBlocked] = useState(null)
  const { at, names, passed } = steps
  const title = L({ zh: '选择任务', en: 'Choose a task' })
  const rename = L({ zh: '编辑任务名', en: 'Edit task name' })
  const complete = L({ zh: '已完成', en: 'Complete' })
  useLayoutEffect(() => {
    if (!choosing) return
    const current = list.current?.querySelector('[aria-current="step"]')
    current?.focus({ preventScroll: true })
    current?.scrollIntoView({ block: 'nearest' })
  }, [choosing])
  useEffect(() => {
    if (blocked === null) return
    const handle = setTimeout(() => setBlocked(null), 2600)
    return () => clearTimeout(handle)
  }, [blocked])

  function close() {
    setBlocked(null)
    setChoosing(false)
  }
  function select(index) {
    if (!edit && !steps.open[index]) {
      setBlocked(index)
      return
    }
    close()
    if (index !== at) steps.go(index)
  }

  return (
    <>
      {names.length > 1 && (
        <button
          type="button"
          className="task-trigger"
          aria-haspopup="dialog"
          aria-expanded={choosing}
          title={title}
          onClick={() => setChoosing(true)}
        >
          <span className="task-position" data-done={passed[at] || undefined}>
            {passed[at] && <Check size={14} strokeWidth={3} aria-label={complete} />}
            {at + 1}
            <span>/</span>
            {names.length}
          </span>
          <TaskName steps={steps} at={at} />
          <ChevronDown size={16} aria-hidden="true" />
        </button>
      )}
      {edit && (
        <button type="button" className="task-edit" {...mark('step')} title={rename} aria-label={rename}>
          {names.length === 1 && <TaskName steps={steps} at={at} />}
          <Pencil size={15} aria-hidden="true" />
        </button>
      )}
      {choosing && (
        <PlayDialog title={title} close={close} closeLabel={tr('关闭')} className="task-dialog">
          <ol ref={list} onKeyDown={focusChoice} className="task-list">
            {names.map((_, index) => {
              const active = index === at
              const done = passed[index]
              const locked = !edit && !steps.open[index]
              return (
                <li key={index}>
                  <button
                    type="button"
                    className="task-choice"
                    data-done={done || undefined}
                    data-blocked={locked ? '' : undefined}
                    aria-current={active ? 'step' : undefined}
                    aria-disabled={locked || undefined}
                    title={locked ? tr('请先完成前一个任务') : undefined}
                    onClick={() => select(index)}
                  >
                    <span className="task-seal">{index + 1}</span>
                    <TaskName steps={steps} at={index} />
                    {done ? (
                      <Check size={17} strokeWidth={3} aria-label={complete} />
                    ) : locked ? (
                      <Lock size={15} aria-label={L({ zh: '未解锁', en: 'Locked' })} />
                    ) : (
                      <ChevronRight size={17} aria-hidden="true" />
                    )}
                  </button>
                  {blocked === index && (
                    <div role="status" className="task-blocked">
                      {tr('请先完成前一个任务')}
                    </div>
                  )}
                </li>
              )
            })}
          </ol>
        </PlayDialog>
      )}
    </>
  )
}
