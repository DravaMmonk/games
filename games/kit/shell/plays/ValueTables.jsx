import { usePlayOptions } from '../../play/options.jsx'
import { SignalHead, signalText } from '../../play/signals/Signal.jsx'
import { focusChoice } from '../../play/Frame.jsx'
import RunDock from '../RunDock.jsx'
import Verdict from '../Verdict.jsx'
import { checkAction } from '../useCheckOnce.js'
import { L, tr } from '../i18n.js'
import { FormulaText } from '../FormulaText.jsx'
import PlayLayout from './PlayLayout.jsx'
import { useCheckedWork } from './useWork.js'

// Move across the choices or down the same column without leaving the table.
function moveChoice(event) {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
  const button = event.currentTarget
  const row = button.closest('tr')
  const column = button.dataset.value
  const target =
    event.key === 'ArrowRight' ? button.nextElementSibling :
    event.key === 'ArrowLeft' ? button.previousElementSibling :
    (event.key === 'ArrowDown' ? row.nextElementSibling : event.key === 'ArrowUp' ? row.previousElementSibling : null)
      ?.querySelector(`button[data-value="${column}"]`)
  if (!target) return
  event.preventDefault()
  target.focus()
}

/** Compare values row by row, classify an entire table, or try a row to reveal a value. */
export default function ValueTables({ screen, resource, play }) {
  const { tables, labels, mode } = resource
  const { signals } = usePlayOptions()
  const tf = (value) => L(labels.values[Number(value)])
  const { work: state, verdict: checked, check, change, edits } = useCheckedWork(screen, {
    undo: mode !== 'try',
    read: (saved) => ({ fill: {}, marks: {}, tried: {}, ...saved }),
    write: (state) => state,
  }, resource.judge)
  const update = patch => change({ ...state, ...patch })
  const rowStatus = (k) => {
    if (checked?.unanswered.has(k)) return tr('未作答')
    if (checked?.wrong.has(k)) return tr('答错')
    return null
  }
  const tryRow = (f, k) => {
    const next = { ...state, tried: { ...state.tried, [`${f}:${k}`]: true } }
    change(next)
  }

  const table = (fi, { fill = false } = {}) => {
    const { headers, title, rows, inputKeys = [] } = tables[fi]
    const inputs = inputKeys.map(id => Object.hasOwn(signals,id) && signals[id])
    return (
      <div className="kit-table-scroll">
        <table className="vt-table">
          <thead><tr>{headers.map((header, k) => <th key={k} scope="col">{inputs[k] ? <SignalHead def={inputs[k]}>{L(inputs[k].label)}</SignalHead> : <FormulaText text={header} />}</th>)}<th className="is-value" scope="col"><FormulaText text={title} /></th></tr></thead>
          <tbody>
            {rows.map(({ given, value }, k) => {
              const tried = state.tried[`${fi}:${k}`]
              const guess = state.fill[k]
              const status = fill && rowStatus(k)
              return (
                <tr key={k} className={status ? 'is-wrong' : ''}>
                  {given.map((item, j) => <td key={j}><span className={item ? 'is-t' : 'is-f'}>{L(signalText(inputs[j],item,tf(item)))}</span></td>)}
                  <td className="is-value">
                    {fill ? (
                      <div className="vt-answer">
                        <span className="vt-pick" role="group">
                          {[true, false].map((v) => (
                            <button
                              key={String(v)}
                              type="button"
                              className={`vt-cell ${v ? 'is-t' : 'is-f'}`}
                              data-value={String(v)}
                              aria-label={tr('第 {k} 行：{value}', { k: k + 1, value: tf(v) })}
                              aria-pressed={guess === v}
                              aria-invalid={status ? true : undefined}
                              onKeyDown={moveChoice}
                              onClick={() => update({ fill: { ...state.fill, [k]: guess === v ? undefined : v } })}
                            >
                              {tf(v)}
                            </button>
                          ))}
                        </span>
                        {status && <span className="vt-answer-status">{status}</span>}
                      </div>
                    ) : tried ? (
                      <span className={`vt-cell is-shown ${value ? 'is-t' : 'is-f'}`}>{tf(value)}</span>
                    ) : (
                      <button type="button" className="vt-cell" onClick={() => tryRow(fi, k)}>{tr('尝试')}</button>
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    )
  }

  const stage = (
    <div className={play.stage}>
      {mode === 'fill' && table(0, { fill: true })}
      {mode === 'try' && table(0)}
      {mode === 'classify' && tables.map(({ title }, k) => (
        <section key={k} className={`vt-claim ${rowStatus(k) ? 'is-wrong' : ''}`}>
          <header>
            <b><FormulaText text={title} /></b>
            {rowStatus(k) && <span className="vt-answer-status">{rowStatus(k)}</span>}
            <span className="vt-mark-pick" role="group" onKeyDown={focusChoice}>
              {[[true, L(labels.classify[1])], [false, L(labels.classify[0])]].map(([v, label]) => (
                <button key={label} type="button" aria-invalid={rowStatus(k) ? true : undefined} aria-pressed={state.marks[k] === v} onClick={() => update({ marks: { ...state.marks, [k]: v } })}>{label}</button>
              ))}
            </span>
          </header>
          <details><summary>{L(labels.inspect)}</summary>{table(k)}</details>
        </section>
      ))}
    </div>
  )
  const tried = mode === 'try' && play.checks === 'shown'
  const results = checked && (
    <Verdict pass={checked.pass}>
      {checked.pass ? L(resource.accepted) : mode === 'try' ? L(resource.retry) : <>
        {checked.unanswered.size > 0 && tr('还有 {count} 项未作答。', { count: checked.unanswered.size })}
        {checked.unanswered.size > 0 && checked.wrong.size > 0 && ' '}
        {checked.wrong.size > 0 && tr('有 {count} 项答错，请修改标出的答案。', { count: checked.wrong.size })}
      </>}
    </Verdict>
  )
  const answers = mode === 'classify' ? state.marks : state.fill
  const total = mode === 'classify' ? tables.length : tables[0].rows.length
  const filled = Array.from({length:total}, (_,i)=>answers[i]).filter(answer=>typeof answer === 'boolean').length
  const dock = <RunDock go={checkAction(check, Boolean(checked?.pass))}
    edits={edits}
    meta={!tried && <span className="answer-count" role="status" aria-atomic="true">
      <span className="answer-meter" aria-hidden="true">
        {total <= 8
          ? Array.from({ length: total }, (_, k) => <i key={k} data-filled={typeof answers[k] === 'boolean' || undefined} />)
          : <i style={{ '--portion': (100 * filled / total) + '%' }} />}
      </span>
      <span className="answer-number"><span>{L({ zh: '已填', en: 'Filled' })} </span>{filled} / {total}</span>
    </span>}
  />
  return <PlayLayout screen={screen} play={play} stage={stage} results={results} dock={dock} />
}
