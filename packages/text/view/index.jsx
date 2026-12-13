import { L } from "kernel/view"
import { tr } from 'kernel/words'
import { TextCursorInput } from 'lucide-react'
import './answer.css'

function moveOption(event, choices, onChange) {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
  const keys = ['ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowDown', 'Home', 'End']
  if (!keys.includes(event.key)) return
  const buttons = [...event.currentTarget.querySelectorAll('[role="radio"]')]
  const current = buttons.indexOf(event.target)
  if (current < 0) return
  event.preventDefault()
  const step = keys.indexOf(event.key) < 2 ? -1 : 1
  const index = event.key === 'Home' ? 0 : event.key === 'End' ? choices.length - 1
    : (current + step + choices.length) % choices.length
  buttons[index].focus()
  onChange(choices[index])
}

/** The answer the player gives: a text box, or one of the task's choices. Enter checks it. */
export function Answer({ task, work, onChange, onSubmit }) {
  const focused = Math.max(0, task.choices?.indexOf(work) ?? -1)
  if (task.choices) return (
    <div className="text-answer-choices" role="radiogroup" aria-label={tr("答案")} onKeyDown={(event) => moveOption(event, task.choices, onChange)}>
      {task.choices.map((value, index) => (
        <button key={index} type="button" role="radio" tabIndex={index === focused ? 0 : -1} aria-checked={work === value} className={work === value ? 'is-on' : ''} onClick={() => onChange(value)}>{L(value)}</button>
      ))}
    </div>
  )
  return (
    <form className="text-answer" onSubmit={(event) => { event.preventDefault(); onSubmit?.() }}>
      <input value={work} onChange={(event) => onChange(event.target.value)} aria-label={tr("答案")} placeholder={tr("在这里作答")}
        enterKeyHint="done" autoComplete="off" autoCapitalize="off" spellCheck={false} />
    </form>
  )
}

export function register(kernel) {
  kernel.play('text/answer', { component: Answer, preview: Answer, modes: ['preview', 'edit'], icon: TextCursorInput })
}
