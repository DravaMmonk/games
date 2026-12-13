import { focusChoice } from '../play/Frame.jsx'
import { useLayoutEffect, useRef } from 'react'
import { T as catalogText } from 'kernel/words'
import { Check, Circle, EyeOff, Image, X } from 'lucide-react'
import { L, keyOf, tr } from './i18n.js'
import { WORDS } from './words.js'
import { useEdit, useMark } from './edit.js'
import { AddMark } from './EditMarks.jsx'

/**
 * A level's tests as tabs, the same in every game: in a level's strip on a desktop (a row of chips) or across
 * the top of the phone page. Each shows whether it passed once checked, and hidden tests (shown once the level is
 * solved) say so; a sample (a larger picture the board also runs on, never judged) shows a picture instead. While the
 * studio edits, each tab is a test of the content to pick (edit.js), and a + adds one.
 *
 * With no states, the tabs only select an example. Inline tabs sit inside the play area; authored tabs can pick tests
 * from the current task in Studio. `first` puts a case first visually, keeping its original test index.
 */
export default function TestTabs({ tests, states, index, first, onSelect, phone = false, inline = false, authored = true, label = L }) {
  const row = useRef(null)
  useLayoutEffect(() => {
    const el = phone ? row.current : row.current?.closest('.wb-tests')
    const chosen = row.current?.querySelector('[aria-pressed="true"]')
    if (!chosen || !el || el.scrollWidth <= el.clientWidth) return
    const bounds = el.getBoundingClientRect()
    const tab = chosen.getBoundingClientRect()
    if (tab.left < bounds.left || tab.right > bounds.right - 4) {
      el.scrollLeft += tab.left - bounds.left - Math.max(0, (bounds.width - tab.width) / 2)
    }
  }, [index, phone])
  const edit = useEdit()
  const mark = useMark()
  const shown = tests.filter((t) => !t.hidden && !t.sample).length
  const tabs = tests.map((t, k) => {
    const state = states?.[k] ?? null
    const active = k === index ? (phone ? 'is-on' : 'is-active') : ''
    const name = label(t.label)
    // Compact generated case numbers, retaining authored names and the selected case's parameters.
    const ordinal = L(WORDS.test(k))
    const numbered = phone && !edit && typeof name === 'string' && (name === ordinal || name.startsWith(ordinal + ' · '))
    const caption = numbered ? String(k + 1) + (active ? name.slice(ordinal.length) : '') : name
    const full = typeof name === 'string' ? name + (t.hidden ? ' · ' + tr('隐藏') : '') : undefined
    const field = t.sample ? 'sample' : t.hidden ? `hidden[${k - shown}]` : `tests[${k}]`
    return (
      <button key={`${k}-${keyOf(t.label)}`} type="button" {...(authored && mark(field, 'task', () => onSelect(k)))}
        className={`reading-choice ${phone ? 'pb-test' : 'test-row'} ${active} ${state ? `is-${state}` : ''} ${t.sample ? 'is-sample' : ''}`}
        onClick={() => onSelect(k)} aria-pressed={k === index} title={full} aria-label={full}>
        {t.sample ? <Image size={phone ? 12 : 13} /> : state === 'pass' ? <Check size={phone ? 12 : 13} /> : state === 'fail' ? <X size={phone ? 12 : 13} /> : states && <Circle size={phone ? 10 : 11} />}
        <span>{caption}</span>
        {t.hidden && (phone ? <EyeOff size={14} aria-hidden="true" /> : <em className="hidden-tag">{tr('隐藏')}</em>)}
      </button>
    )
  })
  if (first > 0 && first < tabs.length) tabs.unshift(...tabs.splice(first, 1))
  const add = authored && edit && <AddMark at="tests" label={catalogText("测试", {}, "test-tabs")} />
  if (phone) return <nav ref={row} onKeyDown={focusChoice} className={inline ? 'pb-tests tests-inline' : 'pb-tests'} aria-label={tr('测试')}>{tabs}{add}</nav>
  return <ol ref={row} onKeyDown={focusChoice} className={inline ? 'test-list tests-inline' : 'test-list'}>{tabs.map((tab) => <li key={tab.key}>{tab}</li>)}{add && <li>{add}</li>}</ol>
}
