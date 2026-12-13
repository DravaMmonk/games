import { Check, Minus, X } from 'lucide-react'
import { ReadingStrip } from '../../play/Monitor.jsx'
import RowTable from '../RowTable.jsx'
import { L } from '../i18n.js'
import { WORDS } from '../words.js'

// Values keep their native type for styling. A false value is not a failed check.
function reading(text, value) {
  if (typeof value !== 'boolean') return L(text)
  return <span className={`truth-reading ${value ? 'is-t' : 'is-f'}`}>{L(text)}</span>
}

const resultLabel = state => L(state === 'pass' ? WORDS.passed : { zh: '错误', en: 'Incorrect' })

function result({ got, state, values, preview }) {
  if (preview && !state) return reading(got, values.got)
  if (!state) return (
    <span className="case-pending" role="img" aria-label={L({ zh: '尚未验证', en: 'Not checked yet' })}>
      <Minus size={16} aria-hidden="true" />
    </span>
  )
  const pass = state === 'pass'
  const Icon = pass ? Check : X
  const missing = !pass && values && values.got == null
  return (
    <span className={`case-result is-${state}`}>
      <Icon size={16} strokeWidth={3} role="img" aria-label={resultLabel(state)} />
      {missing ? '—' : L(got)}
    </span>
  )
}

/** Pick a case to inspect its inputs and result, with the target column controlled by the play. */
export default function CaseTable({ play, inputs, rows, at, select, locked }) {
  // Each column presents one binary case.
  // Formulae and structured values still need the full-width table.
  const target = play.target === 'shown'
  const signal = rows.length && rows.every(row => row.values && inputs.every(({ key }) =>
    typeof row.values.given[key] === 'boolean') && (!target || typeof row.values.want === 'boolean'))
  if (signal) {
    const fields = [
      ...inputs.map(({ key, label, head }) => ({
        label: L(label), head, role: 'given', text: r => r.given[key], value: r => r.values.given[key],
      })),
      ...(target ? [{ label: L(WORDS.wanted), role: 'wanted', text: r => r.want, value: r => r.values.want }] : []),
      { label: L(WORDS.result), role: 'got', text: r => r.got || '–', value: r => r.values.got },
    ]
    const name = L({ zh: '测试', en: 'Case' })
    return <ReadingStrip heading={name} labels={fields.map(f => f.head ?? f.label)} count={rows.length}
      current={at} choose={select} locked={locked} missed={k => rows[k].state === 'fail'}
      label={k => [name + ' ' + (k + 1), ...fields.filter(f => f.role !== 'got' || rows[k].state || rows[k].preview)
        .map(f => f.label + ' ' + L(f.text(rows[k]))),
        rows[k].state && resultLabel(rows[k].state)].filter(Boolean).join(' · ')}
      cell={(k, j) => {
        const field = fields[j], row = rows[k]
        const output = field.role === 'got'
        const text = L(field.text(row))
        const Icon = row.state === 'pass' ? Check : X
        return { role: field.role, on: field.value(row) === true, pending: output && !row.state && !row.preview,
          bad: output && row.state === 'fail', text: output && row.state ? <><Icon size={13} strokeWidth={3} aria-hidden="true" />{text}</> : text }
      }} />
  }
  const columns = inputs.map(({ key, label, head }) => ({
    key: `input:${key}`, label, head, cell: ({ given, values }) => reading(given[key], values?.given?.[key]),
  }))
  if (play.target === 'shown') {
    columns.push({ key: 'target', label: WORDS.wanted, className: 'case-target', cell: ({ want, values }) => reading(want, values?.want) })
  }
  columns.push({ key: 'result', label: WORDS.result, className: 'case-output', cell: result })
  return <RowTable rows={rows} columns={columns} onPick={select} rowClass={(index) => [index === at ? 'is-on' : '', rows[index].state ? 'is-'+rows[index].state : ''].join(' ')} />
}
